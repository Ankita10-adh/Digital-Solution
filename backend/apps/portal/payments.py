import uuid

from django.conf import settings
from django.utils import timezone

from .models import Payment

DEMO_BANK_DETAILS = {
    "bank_name": "Digital Demo Bank Ltd. (Sandbox)",
    "account_name": "Digital Solutions Pvt. Ltd. (Demo)",
    "account_number": "0010-2030-4050-6070",
    "branch": "Kathmandu Main Branch (Demo)",
    "swift_code": "DEMONPKA",
}


def is_sandbox():
    return settings.PAYMENT_MODE == "sandbox"


def generate_sandbox_txn_id(method):
    prefixes = {
        Payment.Method.ESEWA: "ESEWA-SBX",
        Payment.Method.KHALTI: "KHALTI-SBX",
        Payment.Method.BANK_TRANSFER: "BANK-SBX",
    }
    prefix = prefixes.get(method, "PAY-SBX")
    return f"{prefix}-{uuid.uuid4().hex[:10].upper()}"


def initiate_gateway_payment(payment):
    """
    Prepares a sandbox/gateway payment (eSewa / Khalti / demo Bank transfer).

    In sandbox mode this returns simulated checkout metadata for the frontend modal.
    When launching live, set PAYMENT_MODE=live and replace the live branch below with
    eSewa ePay v2 / Khalti ePayment v2 initiation calls using settings.ESEWA_* / KHALTI_*.
    Real bank transfers stay manual pending verification even in live mode.
    """
    if payment.method not in Payment.SANDBOX_METHODS:
        return None
    if is_sandbox():
        if not payment.transaction_id:
            payment.transaction_id = generate_sandbox_txn_id(payment.method)
        payment.is_sandbox = True
        payment.save(update_fields=["transaction_id", "is_sandbox", "updated_at"])
        meta = {
            "mode": "sandbox",
            "gateway": payment.method,
            "gateway_label": payment.get_method_display(),
            "reference": payment.reference,
            "transaction_id": payment.transaction_id,
            "amount": f"{payment.amount:.2f}",
            "can_keep_pending": payment.method == Payment.Method.BANK_TRANSFER,
        }
        if payment.method == Payment.Method.BANK_TRANSFER:
            meta["bank_details"] = DEMO_BANK_DETAILS
        return meta
    if payment.method == Payment.Method.BANK_TRANSFER:
        # In live mode bank transfers are always manual pending verification.
        return None
    raise NotImplementedError(
        f"Live {payment.get_method_display()} integration is not configured yet. "
        "Keep PAYMENT_MODE=sandbox for demo or wire live credentials in apps/portal/payments.py."
    )


def complete_sandbox_payment(payment, outcome):
    """Finalizes a pending sandbox eSewa/Khalti/Bank transfer payment with 'success' or 'failed'."""
    if not is_sandbox():
        raise ValueError("Sandbox payment confirmation is disabled in live mode.")
    if payment.method not in Payment.SANDBOX_METHODS or not payment.is_sandbox:
        raise ValueError("Only sandbox eSewa, Khalti, or demo bank transfer payments can be confirmed here.")
    if payment.status != Payment.Status.PENDING:
        raise ValueError("This payment has already been processed.")

    if outcome == "success":
        if not payment.transaction_id:
            payment.transaction_id = generate_sandbox_txn_id(payment.method)
        payment.status = Payment.Status.PAID
        payment.paid_at = timezone.now()
        payment.save(update_fields=["transaction_id", "status", "paid_at", "updated_at"])
    elif outcome == "failed":
        payment.status = Payment.Status.FAILED
        payment.save(update_fields=["status", "updated_at"])
    else:
        raise ValueError("Outcome must be 'success' or 'failed'.")
    return payment
