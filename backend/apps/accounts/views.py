from django.conf import settings
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework import status, viewsets
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.throttling import ScopedRateThrottle

from apps.core.notify import send_password_changed, send_password_reset, send_welcome

from apps.core.permissions import IsAdminRole, IsDashboardUser

from .serializers import (
    ChangePasswordSerializer, PasswordResetConfirmSerializer, PasswordResetRequestSerializer,
    PasswordResetTokenSerializer, ProfileSerializer, RegisterSerializer, UserCreateSerializer, UserSerializer,
)
from django.contrib.auth import get_user_model

User = get_user_model()


def _set_cookie(response, name, value, max_age, path="/"):
    response.set_cookie(
        name, value, max_age=max_age, httponly=True, secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE, path=path,
    )


def _set_auth_cookies(response, access, refresh):
    jwt = settings.SIMPLE_JWT
    _set_cookie(response, settings.ACCESS_COOKIE, access, int(jwt["ACCESS_TOKEN_LIFETIME"].total_seconds()))
    # refresh cookie is only sent to the auth endpoints
    _set_cookie(response, settings.REFRESH_COOKIE, refresh, int(jwt["REFRESH_TOKEN_LIFETIME"].total_seconds()), path="/api/auth/")


def _clear_auth_cookies(response):
    response.delete_cookie(settings.ACCESS_COOKIE, path="/", samesite=settings.COOKIE_SAMESITE)
    response.delete_cookie(settings.REFRESH_COOKIE, path="/api/auth/", samesite=settings.COOKIE_SAMESITE)


class LoginView(APIView):
    """One login for customers and staff. The role in the response decides where the app sends them."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        ident = str(request.data.get("username", "")).strip()
        if "@" in ident:  # sign in with email address
            match = User.objects.filter(email__iexact=ident).first()
            ident = match.username if match else ident
        serializer = TokenObtainPairSerializer(data={"username": ident, "password": request.data.get("password", "")})
        try:
            serializer.is_valid(raise_exception=True)
        except AuthenticationFailed:
            return Response({"detail": "Invalid email/username or password."}, status=status.HTTP_401_UNAUTHORIZED)
        data = serializer.validated_data
        response = Response({"user": UserSerializer(serializer.user).data})
        _set_auth_cookies(response, data["access"], data["refresh"])
        return response


class RegisterView(APIView):
    """Customer self-registration. Signs the new customer straight in."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "register"

    def post(self, request):
        s = RegisterSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.save()
        refresh = RefreshToken.for_user(user)
        response = Response({"user": UserSerializer(user).data}, status=status.HTTP_201_CREATED)
        _set_auth_cookies(response, str(refresh.access_token), str(refresh))
        send_welcome(user)
        return response


class RefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        raw = request.COOKIES.get(settings.REFRESH_COOKIE)
        if not raw:
            return Response({"detail": "No refresh token."}, status=status.HTTP_401_UNAUTHORIZED)
        try:
            old = RefreshToken(raw)
            old.blacklist()  # rotate: old refresh token can't be reused
            user = User.objects.get(pk=old["user_id"], is_active=True)
            new = RefreshToken.for_user(user)
        except (TokenError, User.DoesNotExist):
            response = Response({"detail": "Invalid or expired token."}, status=status.HTTP_401_UNAUTHORIZED)
            _clear_auth_cookies(response)
            return response
        response = Response({"detail": "refreshed"})
        _set_auth_cookies(response, str(new.access_token), str(new))
        return response


class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request):
        raw = request.COOKIES.get(settings.REFRESH_COOKIE)
        if raw:
            try:
                RefreshToken(raw).blacklist()
            except TokenError:
                pass
        response = Response({"detail": "Logged out."})
        _clear_auth_cookies(response)
        return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(ProfileSerializer(request.user).data)

    def patch(self, request):
        s = ProfileSerializer(request.user, data=request.data, partial=True)
        s.is_valid(raise_exception=True)
        s.save()
        return Response(s.data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        s = ChangePasswordSerializer(data=request.data, context={"request": request})
        s.is_valid(raise_exception=True)
        request.user.set_password(s.validated_data["new_password"])
        request.user.save()
        raw = request.COOKIES.get(settings.REFRESH_COOKIE)
        if raw:
            try:
                RefreshToken(raw).blacklist()
            except TokenError:
                pass
        response = Response({"detail": "Password updated. Please log in again."})
        _clear_auth_cookies(response)
        return response


class PasswordResetRequestView(APIView):
    """Send a time-limited password reset link. Always returns 200 to prevent account enumeration."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request):
        s = PasswordResetRequestSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        email = s.validated_data["email"]
        user = User.objects.filter(email__iexact=email, is_active=True).first()
        if user and user.has_usable_password():
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = f"{settings.FRONTEND_URL.rstrip('/')}/reset-password/{uid}/{token}"
            send_password_reset(user, reset_url)
        return Response({"detail": "If an account with that email exists, we've sent a password reset link."})


class PasswordResetValidateView(APIView):
    """Check whether a reset link is still valid before showing the new-password form."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset_confirm"

    def post(self, request):
        s = PasswordResetTokenSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return Response({"valid": True})


class PasswordResetConfirmView(APIView):
    """Set a new password using a valid reset token and revoke all existing refresh sessions."""

    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset_confirm"

    def post(self, request):
        s = PasswordResetConfirmSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        user = s.validated_data["user"]
        user.set_password(s.validated_data["new_password"])
        user.save()
        for ot in OutstandingToken.objects.filter(user=user):
            BlacklistedToken.objects.get_or_create(token=ot)
        send_password_changed(user)
        response = Response({"detail": "Your password has been reset. You can now sign in with your new password."})
        _clear_auth_cookies(response)
        return response


class UserViewSet(viewsets.ModelViewSet):
    """Admin-only: manage dashboard users."""

    queryset = User.objects.all().order_by("id")
    permission_classes = [IsAdminRole]

    def get_serializer_class(self):
        return UserCreateSerializer if self.action == "create" else UserSerializer
