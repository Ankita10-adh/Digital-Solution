import io

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.cache import cache
from django.test import override_settings
from PIL import Image
from rest_framework.test import APIClient, APITestCase

from apps.blog.models import BlogPost
from apps.inquiries.models import Inquiry
from apps.services.models import Service

User = get_user_model()


def make_image(fmt="PNG", name="t.png"):
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), "red").save(buf, fmt)
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


class BaseTest(APITestCase):
    def setUp(self):
        cache.clear()  # reset rate-limit counters between tests
        self.admin = User.objects.create_user("admin", "a@x.com", "StrongPass123!", role="admin")
        self.client = APIClient(enforce_csrf_checks=True)

    def login(self):
        # fetch CSRF cookie first, as the React app does
        token = self.client.get("/api/auth/csrf/").json()["csrfToken"]
        r = self.client.post("/api/auth/login/", {"username": "admin", "password": "StrongPass123!"}, format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(r.status_code, 200, r.content)
        self.csrf = self.client.cookies["csrftoken"].value
        return r


class PublicApiTests(BaseTest):
    def test_health(self):
        self.assertEqual(self.client.get("/api/health/").json(), {"status": "ok"})

    def test_only_active_services_public(self):
        Service.objects.create(title="A", short_description="a")
        Service.objects.create(title="B", short_description="b", is_active=False)
        data = self.client.get("/api/services/").json()
        self.assertEqual([s["title"] for s in data], ["A"])

    def test_blog_only_published_and_search_and_sanitize(self):
        BlogPost.objects.create(title="Hello Django", content="<p>django rocks</p><script>alert(1)</script>", status="published")
        BlogPost.objects.create(title="Secret draft", content="x", status="draft")
        r = self.client.get("/api/blog/posts/?search=django").json()
        self.assertEqual(r["count"], 1)
        detail = self.client.get("/api/blog/posts/hello-django/").json()
        self.assertNotIn("<script>", detail["content"])
        self.assertEqual(self.client.get("/api/blog/posts/secret-draft/").status_code, 404)

    def test_admin_endpoints_require_login(self):
        for url in ["/api/admin/services/", "/api/admin/inquiries/", "/api/admin/dashboard-stats/", "/api/admin/users/"]:
            self.assertIn(self.client.get(url).status_code, (401, 403), url)


class ContactTests(BaseTest):
    payload = {"name": "Sita", "email": "sita@example.com", "subject": "Hi", "message": "I need a website please."}

    @override_settings(CONTACT_NOTIFY_EMAIL="")
    def test_contact_saves_and_emails(self):
        r = self.client.post("/api/contact/", self.payload, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(Inquiry.objects.count(), 1)
        self.assertEqual(len(mail.outbox), 1)  # auto-reply only when staff inbox unset

    @override_settings(CONTACT_NOTIFY_EMAIL="staff@example.com")
    def test_contact_notifies_staff_and_auto_replies(self):
        r = self.client.post("/api/contact/", self.payload, format="json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(len(mail.outbox), 2)

    def test_validation(self):
        r = self.client.post("/api/contact/", {**self.payload, "email": "nope", "message": "short"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("email", r.json())
        self.assertIn("message", r.json())

    def test_honeypot_blocks_bots(self):
        r = self.client.post("/api/contact/", {**self.payload, "website": "http://spam"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(Inquiry.objects.count(), 0)


class ContactThrottleTest(BaseTest):
    def test_contact_rate_limited(self):
        codes = [self.client.post("/api/contact/", {"name": "A B", "email": "a@b.com", "subject": "s", "message": "long enough message"}, format="json").status_code for _ in range(7)]
        self.assertIn(429, codes)


class AuthAndDashboardTests(BaseTest):
    def test_login_sets_httponly_cookies(self):
        r = self.login()
        self.assertTrue(r.cookies["ds_access"]["httponly"])
        self.assertTrue(r.cookies["ds_refresh"]["httponly"])
        self.assertNotIn("access", r.json())  # tokens never exposed to JS

    def test_bad_login(self):
        r = self.client.post("/api/auth/login/", {"username": "admin", "password": "wrong"}, format="json")
        self.assertEqual(r.status_code, 401)

    def test_crud_needs_csrf_header(self):
        self.login()
        r = self.client.post("/api/admin/services/", {"title": "X", "short_description": "y"}, format="json")
        self.assertEqual(r.status_code, 403)  # cookie auth without CSRF token is rejected
        r = self.client.post("/api/admin/services/", {"title": "X", "short_description": "y"}, format="json", HTTP_X_CSRFTOKEN=self.csrf)
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["slug"], "x")

    def test_reorder_and_stats(self):
        self.login()
        a = Service.objects.create(title="A", short_description="a")
        b = Service.objects.create(title="B", short_description="b")
        r = self.client.post("/api/admin/services/reorder/", {"ids": [b.id, a.id]}, format="json", HTTP_X_CSRFTOKEN=self.csrf)
        self.assertEqual(r.status_code, 200)
        self.assertEqual([s["title"] for s in self.client.get("/api/admin/services/").json()], ["B", "A"])
        self.assertEqual(self.client.get("/api/admin/dashboard-stats/").json()["services"], 2)

    def test_image_upload_validation(self):
        self.login()
        ok = self.client.post("/api/admin/team/", {"name": "N", "role": "R", "photo": make_image()}, format="multipart", HTTP_X_CSRFTOKEN=self.csrf)
        self.assertEqual(ok.status_code, 201, ok.content)
        fake = SimpleUploadedFile("evil.png", b"<?php echo 1; ?>", content_type="image/png")
        bad = self.client.post("/api/admin/team/", {"name": "N", "role": "R", "photo": fake}, format="multipart", HTTP_X_CSRFTOKEN=self.csrf)
        self.assertEqual(bad.status_code, 400)

    def test_inquiry_inbox_and_csv_injection_safe(self):
        Inquiry.objects.create(name="=cmd()", email="a@b.com", subject="s", message="m")
        self.login()
        i = self.client.get("/api/admin/inquiries/").json()["results"][0]
        self.assertEqual(i["status"], "new")
        self.assertEqual(self.client.get(f"/api/admin/inquiries/{i['id']}/").json()["status"], "read")
        csv_text = self.client.get("/api/admin/inquiries/export/").content.decode()
        self.assertIn("'=cmd()", csv_text)

    def test_logout_blacklists_refresh(self):
        self.login()
        refresh = self.client.cookies["ds_refresh"].value
        self.client.post("/api/auth/logout/", format="json")
        self.client.cookies["ds_refresh"] = refresh
        self.assertEqual(self.client.post("/api/auth/refresh/", format="json").status_code, 401)

    def test_change_password_clears_and_blacklists_refresh(self):
        self.login()
        refresh = self.client.cookies["ds_refresh"].value
        r = self.client.post(
            "/api/auth/change-password/",
            {"old_password": "StrongPass123!", "new_password": "NewStrongPass456!"},
            format="json",
            HTTP_X_CSRFTOKEN=self.csrf,
        )
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.cookies["ds_access"].value, "")
        self.client.cookies["ds_refresh"] = refresh
        self.assertEqual(self.client.post("/api/auth/refresh/", format="json").status_code, 401)

    def test_reorder_rejects_booleans(self):
        self.login()
        r = self.client.post("/api/admin/services/reorder/", {"ids": [True, False]}, format="json", HTTP_X_CSRFTOKEN=self.csrf)
        self.assertEqual(r.status_code, 400)


# ------------------------- customer accounts + portal -------------------------
from apps.portal.models import ServiceRequest  # noqa: E402


def client_for(username=None, password=None):
    c = APIClient(enforce_csrf_checks=True)
    token = c.get("/api/auth/csrf/").json()["csrfToken"]
    c.csrf = token
    if username:
        r = c.post("/api/auth/login/", {"username": username, "password": password}, format="json", HTTP_X_CSRFTOKEN=token)
        assert r.status_code == 200, r.content
    return c


class PortalTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user("staff", "staff@x.com", "StaffPass12345!", role="editor", first_name="Sita")
        self.alice = User.objects.create_user("alice@x.com", "alice@x.com", "AlicePass12345!", role="customer", first_name="Alice")
        self.bob = User.objects.create_user("bob@x.com", "bob@x.com", "BobPass1234567!", role="customer", first_name="Bob")
        self.svc = Service.objects.create(title="Web", short_description="w")
        self.payload = {"title": "My new website", "description": "I need a website with five pages and a form.", "service": self.svc.id, "budget": "50k_150k"}

    def post(self, c, url, data):
        return c.post(url, data, format="json", HTTP_X_CSRFTOKEN=c.csrf)

    def test_register_makes_customer_only_and_signs_in(self):
        c = client_for()
        r = self.post(c, "/api/auth/register/", {"full_name": "New Person", "email": "New@X.com", "password": "Sup3rStrongPass!", "role": "admin"})
        self.assertEqual(r.status_code, 201, r.content)
        u = User.objects.get(email="new@x.com")
        self.assertEqual(u.role, "customer")  # the posted role is ignored
        self.assertTrue(r.cookies["ds_access"]["httponly"])
        self.assertEqual(c.get("/api/auth/me/").json()["role"], "customer")

    def test_register_validation(self):
        c = client_for()
        weak = self.post(c, "/api/auth/register/", {"full_name": "A B", "email": "a@b.com", "password": "123"})
        self.assertEqual(weak.status_code, 400)
        dup = self.post(c, "/api/auth/register/", {"full_name": "Alice A", "email": "alice@x.com", "password": "Sup3rStrongPass!"})
        self.assertEqual(dup.status_code, 400)
        self.assertIn("email", dup.json())

    def test_login_with_email_works_for_customer(self):
        c = client_for("alice@x.com", "AlicePass12345!")
        self.assertEqual(c.get("/api/auth/me/").json()["email"], "alice@x.com")

    def test_customer_cannot_use_admin_api(self):
        c = client_for("alice@x.com", "AlicePass12345!")
        for url in ["/api/admin/services/", "/api/admin/requests/", "/api/admin/inquiries/", "/api/admin/dashboard-stats/", "/api/admin/users/"]:
            self.assertEqual(c.get(url).status_code, 403, url)

    def test_customers_only_see_their_own_requests(self):
        a, b = client_for("alice@x.com", "AlicePass12345!"), client_for("bob@x.com", "BobPass1234567!")
        r = self.post(a, "/api/portal/requests/", self.payload)
        self.assertEqual(r.status_code, 201, r.content)
        rid = r.json()["id"]
        self.assertTrue(r.json()["reference"].startswith("DS-"))
        self.assertEqual(len(a.get("/api/portal/requests/").json()), 1)
        self.assertEqual(b.get("/api/portal/requests/").json(), [])
        self.assertEqual(b.get(f"/api/portal/requests/{rid}/").status_code, 404)
        self.assertEqual(self.post(b, f"/api/portal/requests/{rid}/messages/", {"body": "hi"}).status_code, 404)
        self.assertEqual(self.post(b, f"/api/portal/requests/{rid}/cancel/", {}).status_code, 404)

    def test_customer_cannot_change_status_or_quote(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        rid = self.post(a, "/api/portal/requests/", {**self.payload, "status": "completed", "quote_amount": "1"}).json()["id"]
        req = ServiceRequest.objects.get(pk=rid)
        self.assertEqual(req.status, "submitted")
        self.assertIsNone(req.quote_amount)
        self.assertEqual(a.patch(f"/api/portal/requests/{rid}/", {"status": "completed"}, format="json", HTTP_X_CSRFTOKEN=a.csrf).status_code, 405)

    def test_request_validation(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        r = self.post(a, "/api/portal/requests/", {"title": "x", "description": "short", "budget": "not_sure", "deadline": "2001-01-01"})
        self.assertEqual(r.status_code, 400)
        for f in ("title", "description", "deadline"):
            self.assertIn(f, r.json())

    def test_conversation_internal_notes_and_status_flow(self):
        a, s = client_for("alice@x.com", "AlicePass12345!"), client_for("staff", "StaffPass12345!")
        rid = self.post(a, "/api/portal/requests/", self.payload).json()["id"]
        self.assertEqual(self.post(a, f"/api/portal/requests/{rid}/messages/", {"body": "Any update?"}).status_code, 201)
        # staff sees it, replies publicly and leaves a private note
        self.assertEqual(self.post(s, f"/api/admin/requests/{rid}/messages/", {"body": "We are on it."}).status_code, 201)
        self.assertEqual(self.post(s, f"/api/admin/requests/{rid}/messages/", {"body": "Customer seems price sensitive", "is_internal": True}).status_code, 201)
        seen = [m["body"] for m in a.get(f"/api/portal/requests/{rid}/messages/").json()]
        self.assertEqual(seen, ["Any update?", "We are on it."])  # internal note hidden
        self.assertEqual(len(s.get(f"/api/admin/requests/{rid}/messages/").json()), 3)
        # staff quotes -> customer is emailed and can read the quote
        r = s.patch(f"/api/admin/requests/{rid}/", {"status": "quoted", "quote_amount": "95000", "quote_note": "Includes hosting"}, format="json", HTTP_X_CSRFTOKEN=s.csrf)
        self.assertEqual(r.status_code, 200, r.content)
        got = a.get(f"/api/portal/requests/{rid}/").json()
        self.assertEqual((got["status"], got["quote_note"]), ("quoted", "Includes hosting"))
        self.assertTrue(any("quoted" in m.body.lower() or "Quote sent" in m.body for m in mail.outbox))
        # customer cancels while it is still cancellable
        self.assertEqual(self.post(a, f"/api/portal/requests/{rid}/cancel/", {}).json()["status"], "cancelled")
        self.assertEqual(self.post(a, f"/api/portal/requests/{rid}/messages/", {"body": "hello?"}).status_code, 400)

    def test_cannot_cancel_once_in_progress(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        rid = self.post(a, "/api/portal/requests/", self.payload).json()["id"]
        ServiceRequest.objects.filter(pk=rid).update(status="in_progress")
        self.assertEqual(self.post(a, f"/api/portal/requests/{rid}/cancel/", {}).status_code, 400)

    def test_profile_cannot_escalate_role(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        r = a.patch("/api/auth/profile/", {"phone": "9800000000", "role": "admin", "first_name": "Alicia"}, format="json", HTTP_X_CSRFTOKEN=a.csrf)
        self.assertEqual(r.status_code, 200, r.content)
        self.alice.refresh_from_db()
        self.assertEqual((self.alice.role, self.alice.first_name, self.alice.phone), ("customer", "Alicia", "9800000000"))

    def test_portal_requires_login(self):
        self.assertIn(self.client.get("/api/portal/requests/").status_code, (401, 403))

    def test_staff_cannot_be_created_by_default(self):
        self.assertEqual(User.objects.create_user("x", "x@x.com", "pw").role, "customer")

    def test_negative_quote_rejected(self):
        a, s = client_for("alice@x.com", "AlicePass12345!"), client_for("staff", "StaffPass12345!")
        rid = self.post(a, "/api/portal/requests/", self.payload).json()["id"]
        r = s.patch(f"/api/admin/requests/{rid}/", {"quote_amount": "-100"}, format="json", HTTP_X_CSRFTOKEN=s.csrf)
        self.assertEqual(r.status_code, 400)
        self.assertIn("quote_amount", r.json())

    def test_superuser_flag_exposed_and_readonly(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        self.assertFalse(a.get("/api/auth/me/").json()["is_superuser"])
        a.patch("/api/auth/profile/", {"is_superuser": True}, format="json", HTTP_X_CSRFTOKEN=a.csrf)
        self.alice.refresh_from_db()
        self.assertFalse(self.alice.is_superuser)


class PasswordResetTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            "alice@x.com", "alice@x.com", "AlicePass12345!", role="customer", first_name="Alice"
        )
        self.inactive = User.objects.create_user(
            "off@x.com", "off@x.com", "OffPass1234567!", role="customer", is_active=False
        )
        self.client = APIClient(enforce_csrf_checks=True)

    def _extract_uid_token(self, email_body):
        import re

        match = re.search(r"/reset-password/([^/\s]+)/([^\s]+)", email_body)
        self.assertIsNotNone(match, f"No reset URL found in: {email_body}")
        return match.group(1), match.group(2)

    def test_request_sends_reset_email_and_hides_account_existence(self):
        r = self.client.post("/api/auth/password-reset/", {"email": "ALICE@x.com"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(mail.outbox), 1)
        uid, token = self._extract_uid_token(mail.outbox[0].body)
        self.assertTrue(uid and token)

        # Unknown and inactive accounts get the exact same 200 response with no email sent
        r_unknown = self.client.post("/api/auth/password-reset/", {"email": "nobody@x.com"}, format="json")
        r_inactive = self.client.post("/api/auth/password-reset/", {"email": "off@x.com"}, format="json")
        self.assertEqual(r_unknown.status_code, 200)
        self.assertEqual(r_inactive.status_code, 200)
        self.assertEqual(r.json(), r_unknown.json())
        self.assertEqual(r.json(), r_inactive.json())
        self.assertEqual(len(mail.outbox), 1)

    def test_request_validates_email_format(self):
        r = self.client.post("/api/auth/password-reset/", {"email": "not-an-email"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("email", r.json())
        self.assertEqual(len(mail.outbox), 0)

    def test_validate_and_confirm_reset_full_flow(self):
        # User starts signed in with an active refresh cookie
        c = client_for("alice@x.com", "AlicePass12345!")
        old_refresh = c.cookies["ds_refresh"].value

        # Request reset link
        self.assertEqual(self.client.post("/api/auth/password-reset/", {"email": "alice@x.com"}, format="json").status_code, 200)
        uid, token = self._extract_uid_token(mail.outbox[0].body)

        # Token validates cleanly
        v = self.client.post("/api/auth/password-reset/validate/", {"uid": uid, "token": token}, format="json")
        self.assertEqual(v.status_code, 200)
        self.assertEqual(v.json(), {"valid": True})

        # Confirm with a weak password fails on new_password and leaves token usable
        weak = self.client.post(
            "/api/auth/password-reset/confirm/",
            {"uid": uid, "token": token, "new_password": "123"},
            format="json",
        )
        self.assertEqual(weak.status_code, 400)
        self.assertIn("new_password", weak.json())

        # Confirm with a valid strong password succeeds, clears cookies, sends alert email
        ok = c.post(
            "/api/auth/password-reset/confirm/",
            {"uid": uid, "token": token, "new_password": "NewStrongPass987!"},
            format="json",
            HTTP_X_CSRFTOKEN=c.csrf,
        )
        self.assertEqual(ok.status_code, 200, ok.content)
        self.assertEqual(ok.cookies["ds_access"].value, "")
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("password was changed", mail.outbox[1].subject.lower())

        # Old refresh token is blacklisted (all sessions revoked)
        c.cookies["ds_refresh"] = old_refresh
        self.assertEqual(c.post("/api/auth/refresh/", format="json").status_code, 401)

        # Token cannot be replayed
        replay = self.client.post(
            "/api/auth/password-reset/confirm/",
            {"uid": uid, "token": token, "new_password": "AnotherStrongPass1!"},
            format="json",
        )
        self.assertEqual(replay.status_code, 400)
        self.assertEqual(
            self.client.post("/api/auth/password-reset/validate/", {"uid": uid, "token": token}, format="json").status_code,
            400,
        )

        # Old password rejected, new password works
        self.assertEqual(
            self.client.post("/api/auth/login/", {"username": "alice@x.com", "password": "AlicePass12345!"}, format="json").status_code,
            401,
        )
        self.assertEqual(
            self.client.post("/api/auth/login/", {"username": "alice@x.com", "password": "NewStrongPass987!"}, format="json").status_code,
            200,
        )

    def test_invalid_token_cannot_probe_password_rules(self):
        from django.utils.encoding import force_bytes
        from django.utils.http import urlsafe_base64_encode

        uid = urlsafe_base64_encode(force_bytes(self.user.pk))
        r = self.client.post(
            "/api/auth/password-reset/confirm/",
            {"uid": uid, "token": "bad-token", "new_password": "123"},
            format="json",
        )
        self.assertEqual(r.status_code, 400)
        self.assertIn("detail", r.json())
        self.assertNotIn("new_password", r.json())

    @override_settings(PASSWORD_RESET_TIMEOUT=-1)
    def test_expired_token_rejected(self):
        self.client.post("/api/auth/password-reset/", {"email": "alice@x.com"}, format="json")
        uid, token = self._extract_uid_token(mail.outbox[0].body)
        self.assertEqual(
            self.client.post("/api/auth/password-reset/validate/", {"uid": uid, "token": token}, format="json").status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/auth/password-reset/confirm/",
                {"uid": uid, "token": token, "new_password": "NewStrongPass987!"},
                format="json",
            ).status_code,
            400,
        )

    def test_password_reset_request_rate_limited(self):
        codes = [
            self.client.post("/api/auth/password-reset/", {"email": "nobody@x.com"}, format="json").status_code
            for _ in range(7)
        ]
        self.assertIn(429, codes)


# ------------------------- payments (sandbox + manual) -------------------------
from apps.portal.models import Payment  # noqa: E402


class PaymentTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.staff = User.objects.create_user("staff", "staff@x.com", "StaffPass12345!", role="editor", first_name="Sita")
        self.alice = User.objects.create_user("alice@x.com", "alice@x.com", "AlicePass12345!", role="customer", first_name="Alice")
        self.bob = User.objects.create_user("bob@x.com", "bob@x.com", "BobPass1234567!", role="customer", first_name="Bob")
        self.req = ServiceRequest.objects.create(
            customer=self.alice,
            title="Website redesign",
            description="Complete redesign of our company website with five pages.",
            status="completed",
            quote_amount="100000.00",
        )

    def _post(self, c, url, data, fmt="json"):
        return c.post(url, data, format=fmt, HTTP_X_CSRFTOKEN=c.csrf)

    def test_cannot_pay_before_completed_or_without_quote(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        self.req.status = "in_progress"
        self.req.save(update_fields=["status"])
        r = self._post(a, f"/api/portal/requests/{self.req.id}/payments/", {"method": "esewa", "kind": "full"})
        self.assertEqual(r.status_code, 400)

        self.req.status = "completed"
        self.req.quote_amount = None
        self.req.save(update_fields=["status", "quote_amount"])
        r = self._post(a, f"/api/portal/requests/{self.req.id}/payments/", {"method": "esewa", "kind": "full"})
        self.assertEqual(r.status_code, 400)

    def test_esewa_and_khalti_sandbox_partial_then_full_flow(self):
        a = client_for("alice@x.com", "AlicePass12345!")

        # Partial payment via eSewa sandbox
        r = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/",
            {"method": "esewa", "kind": "partial", "amount": "40000"},
        )
        self.assertEqual(r.status_code, 201, r.content)
        pay_id = r.json()["payment"]["id"]
        self.assertTrue(r.json()["payment"]["is_sandbox"])
        self.assertEqual(r.json()["payment"]["status"], "pending")
        self.assertEqual(r.json()["sandbox"]["gateway"], "esewa")

        # Complete sandbox payment -> partial
        done = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/{pay_id}/sandbox-complete/",
            {"outcome": "success"},
        )
        self.assertEqual(done.status_code, 200, done.content)
        self.assertEqual(done.json()["payment"]["status"], "paid")
        self.assertEqual(done.json()["payment_summary"]["payment_status"], "partial")
        self.assertEqual(done.json()["payment_summary"]["balance_due"], "60000.00")

        # Cannot replay sandbox-complete
        replay = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/{pay_id}/sandbox-complete/",
            {"outcome": "failed"},
        )
        self.assertEqual(replay.status_code, 400)

        # Failed Khalti sandbox attempt leaves balance intact
        rk = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/",
            {"method": "khalti", "kind": "partial", "amount": "60000"},
        )
        self.assertEqual(rk.status_code, 201, rk.content)
        kid = rk.json()["payment"]["id"]
        fail = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/{kid}/sandbox-complete/",
            {"outcome": "failed"},
        )
        self.assertEqual(fail.status_code, 200)
        self.assertEqual(fail.json()["payment"]["status"], "failed")
        self.assertEqual(fail.json()["payment_summary"]["available_to_pay"], "60000.00")

        # Final full payment covers exact remaining balance
        rf = self._post(a, f"/api/portal/requests/{self.req.id}/payments/", {"method": "khalti", "kind": "full"})
        self.assertEqual(rf.status_code, 201, rf.content)
        self.assertEqual(rf.json()["payment"]["amount"], "60000.00")
        fid = rf.json()["payment"]["id"]
        paid = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/{fid}/sandbox-complete/",
            {"outcome": "success"},
        )
        self.assertEqual(paid.status_code, 200)
        self.assertEqual(paid.json()["payment_summary"]["payment_status"], "paid")
        self.assertEqual(paid.json()["payment_summary"]["balance_due"], "0.00")
        self.assertFalse(paid.json()["payment_summary"]["can_pay"])

    def test_bank_transfer_receipt_and_admin_verify_and_reject(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        s = client_for("staff", "StaffPass12345!")

        # Corrupt receipt rejected
        bad_file = SimpleUploadedFile("fake.png", b"not an image", content_type="image/png")
        bad = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/",
            {"method": "bank_transfer", "kind": "partial", "amount": "50000", "receipt": bad_file},
            fmt="multipart",
        )
        self.assertEqual(bad.status_code, 400)
        self.assertIn("receipt", bad.json())

        # Valid bank transfer with receipt photo
        ok = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/",
            {
                "method": "bank_transfer",
                "kind": "partial",
                "amount": "50000",
                "transaction_id": "NICA-12345",
                "customer_note": "Deposited from mobile banking",
                "receipt": make_image(name="slip.png"),
            },
            fmt="multipart",
        )
        self.assertEqual(ok.status_code, 201, ok.content)
        pid = ok.json()["payment"]["id"]
        self.assertIsNotNone(ok.json()["payment"]["receipt"])
        self.assertEqual(ok.json()["payment_summary"]["payment_status"], "pending_verification")
        self.assertEqual(ok.json()["payment_summary"]["available_to_pay"], "50000.00")

        # Cannot overpay remaining available balance while pending
        over = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/",
            {"method": "cash", "kind": "partial", "amount": "60000"},
        )
        self.assertEqual(over.status_code, 400)
        self.assertIn("amount", over.json())

        # Admin sees payment and approves it
        listing = s.get("/api/admin/payments/?status=pending").json()
        self.assertEqual(listing["count"], 1)
        stats = s.get("/api/admin/dashboard-stats/").json()
        self.assertEqual(stats["payments"]["pending"], 1)
        self.assertEqual(stats["payments"]["unpaid_completed"], 1)

        approved = self._post(
            s,
            f"/api/admin/payments/{pid}/verify/",
            {"action": "approve", "admin_note": "Confirmed in bank statement"},
        )
        self.assertEqual(approved.status_code, 200, approved.content)
        self.assertEqual(approved.json()["status"], "paid")
        self.assertEqual(approved.json()["request_payment_summary"]["payment_status"], "partial")

        # Cash payment rejected -> balance remains payable
        cash = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/",
            {"method": "cash", "kind": "full"},
        )
        cid = cash.json()["payment"]["id"]
        rejected = self._post(
            s,
            f"/api/admin/payments/{cid}/verify/",
            {"action": "reject", "admin_note": "Cash not yet received"},
        )
        self.assertEqual(rejected.status_code, 200)
        self.assertEqual(rejected.json()["status"], "rejected")
        self.assertEqual(rejected.json()["request_payment_summary"]["available_to_pay"], "50000.00")

        # Dashboard paid_total reflects only approved payment
        stats2 = s.get("/api/admin/dashboard-stats/").json()
        self.assertEqual(stats2["payments"]["pending"], 0)
        self.assertEqual(stats2["payments"]["paid_total"], "50000.00")

    def test_payment_isolation_and_permissions(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        b = client_for("bob@x.com", "BobPass1234567!")
        pid = self._post(a, f"/api/portal/requests/{self.req.id}/payments/", {"method": "esewa", "kind": "full"}).json()["payment"]["id"]

        self.assertEqual(b.get(f"/api/portal/requests/{self.req.id}/payments/").status_code, 404)
        self.assertEqual(self._post(b, f"/api/portal/requests/{self.req.id}/payments/", {"method": "cash", "kind": "full"}).status_code, 404)
        self.assertEqual(self._post(b, f"/api/portal/requests/{self.req.id}/payments/{pid}/sandbox-complete/", {"outcome": "success"}).status_code, 404)
        self.assertEqual(a.get("/api/admin/payments/").status_code, 403)
        self.assertEqual(self._post(a, f"/api/admin/payments/{pid}/verify/", {"action": "approve"}).status_code, 403)

    @override_settings(PAYMENT_MODE="live")
    def test_live_mode_blocks_sandbox_shortcuts(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        r = self._post(a, f"/api/portal/requests/{self.req.id}/payments/", {"method": "esewa", "kind": "full"})
        self.assertEqual(r.status_code, 503)

        p = Payment.objects.create(
            request=self.req, customer=self.alice, method="esewa", kind="full", amount="100000.00", is_sandbox=True
        )
        blocked = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/{p.id}/sandbox-complete/",
            {"outcome": "success"},
        )
        self.assertEqual(blocked.status_code, 400)

        # Manual bank transfer still works in live mode (stays pending for admin verification)
        p.status = Payment.Status.FAILED
        p.save(update_fields=["status"])
        bt = self._post(a, f"/api/portal/requests/{self.req.id}/payments/", {"method": "bank_transfer", "kind": "partial", "amount": "20000"})
        self.assertEqual(bt.status_code, 201, bt.content)
        self.assertEqual(bt.json()["payment"]["status"], "pending")
        self.assertFalse(bt.json()["payment"]["is_sandbox"])
        self.assertNotIn("sandbox", bt.json())

    def test_client_payments_dashboard_bank_sandbox_and_receipt_upload(self):
        a = client_for("alice@x.com", "AlicePass12345!")
        b = client_for("bob@x.com", "BobPass1234567!")

        # Initiate sandbox bank transfer -> returns demo bank details & can_keep_pending
        bt = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/",
            {"method": "bank_transfer", "kind": "partial", "amount": "30000"},
        )
        self.assertEqual(bt.status_code, 201, bt.content)
        self.assertTrue(bt.json()["sandbox"]["can_keep_pending"])
        self.assertIn("bank_details", bt.json()["sandbox"])
        pid = bt.json()["payment"]["id"]

        # Upload receipt photo afterwards
        up = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/{pid}/receipt/",
            {"receipt": make_image(name="later_slip.png")},
            fmt="multipart",
        )
        self.assertEqual(up.status_code, 200, up.content)
        self.assertIsNotNone(up.json()["receipt"])

        # Another customer cannot upload a receipt to Alice's payment
        self.assertEqual(
            self._post(
                b,
                f"/api/portal/requests/{self.req.id}/payments/{pid}/receipt/",
                {"receipt": make_image(name="bad.png")},
                fmt="multipart",
            ).status_code,
            404,
        )

        # Complete sandbox bank transfer
        done = self._post(
            a,
            f"/api/portal/requests/{self.req.id}/payments/{pid}/sandbox-complete/",
            {"outcome": "success"},
        )
        self.assertEqual(done.status_code, 200, done.content)
        self.assertEqual(done.json()["payment"]["status"], "paid")

        # Client payments overview (/api/portal/payments/) is scoped strictly to own payments
        a_list = a.get("/api/portal/payments/").json()
        self.assertEqual(a_list["payment_mode"], "sandbox")
        self.assertIsNotNone(a_list["bank_details"])
        self.assertEqual(a_list["totals"]["paid_total"], "30000.00")
        self.assertEqual(a_list["totals"]["balance_due"], "70000.00")
        self.assertEqual(len(a_list["results"]), 1)

        b_list = b.get("/api/portal/payments/").json()
        self.assertEqual(b_list["results"], [])
        self.assertEqual(b_list["totals"]["paid_total"], "0.00")
