from django.conf import settings
from rest_framework.authentication import CSRFCheck
from rest_framework import exceptions
from rest_framework_simplejwt.authentication import JWTAuthentication


class CookieJWTAuthentication(JWTAuthentication):
    """Reads the access token from an HttpOnly cookie (JS can't steal it) and
    enforces CSRF on unsafe methods, since browsers send cookies automatically."""

    def authenticate(self, request):
        header = self.get_header(request)
        if header is not None:  # still allow Authorization header (Swagger, scripts, tests)
            raw = self.get_raw_token(header)
            csrf_needed = False
        else:
            raw = request.COOKIES.get(settings.ACCESS_COOKIE)
            csrf_needed = True
        if not raw:
            return None
        validated = self.get_validated_token(raw)
        if csrf_needed:
            self._enforce_csrf(request)
        return self.get_user(validated), validated

    @staticmethod
    def _enforce_csrf(request):
        check = CSRFCheck(lambda r: None)
        check.process_request(request)
        reason = check.process_view(request, None, (), {})
        if reason:
            raise exceptions.PermissionDenied(f"CSRF Failed: {reason}")
