import re

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework import serializers

User = get_user_model()
PHONE_RE = re.compile(r"^[+()\-\s\d]{7,20}$")


class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "role", "phone", "company", "is_active", "is_superuser", "last_login"]
        read_only_fields = ["is_superuser", "last_login"]


class UserCreateSerializer(UserSerializer):
    password = serializers.CharField(write_only=True)

    class Meta(UserSerializer.Meta):
        fields = UserSerializer.Meta.fields + ["password"]

    def validate_password(self, value):
        validate_password(value)
        return value

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class ProfileSerializer(serializers.ModelSerializer):
    """What a signed-in person may edit about themselves (never their role)."""

    class Meta:
        model = User
        fields = ["id", "username", "email", "first_name", "last_name", "phone", "company", "role", "is_superuser"]
        read_only_fields = ["id", "username", "email", "role", "is_superuser"]

    def validate_phone(self, v):
        if v and not PHONE_RE.fullmatch(v):
            raise serializers.ValidationError("Enter a valid phone number.")
        return v


class RegisterSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=150)
    email = serializers.EmailField()
    phone = serializers.CharField(max_length=30, required=False, allow_blank=True)
    company = serializers.CharField(max_length=120, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True)

    def validate_full_name(self, v):
        v = " ".join(v.split())
        if len(v) < 2:
            raise serializers.ValidationError("Enter your name.")
        return v

    def validate_email(self, v):
        v = v.strip().lower()
        if User.objects.filter(email__iexact=v).exists():
            raise serializers.ValidationError("An account with this email already exists. Try signing in instead.")
        return v

    def validate_phone(self, v):
        if v and not PHONE_RE.fullmatch(v):
            raise serializers.ValidationError("Enter a valid phone number.")
        return v

    def validate(self, attrs):
        validate_password(attrs["password"], User(username=attrs["email"], email=attrs["email"]))
        return attrs

    def create(self, data):
        first, _, last = data["full_name"].partition(" ")
        # role is NEVER taken from the request: self-registration always makes a customer
        return User.objects.create_user(
            username=data["email"], email=data["email"], password=data["password"],
            first_name=first, last_name=last, phone=data.get("phone", ""), company=data.get("company", ""),
            role=User.Role.CUSTOMER,
        )


class ChangePasswordSerializer(serializers.Serializer):
    old_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True)

    def validate_old_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Current password is incorrect.")
        return value

    def validate_new_password(self, value):
        validate_password(value, self.context["request"].user)
        return value


def resolve_reset_user(uid, token):
    """Return the active user matching a password-reset uid/token pair, or None."""
    if not uid or not token:
        return None
    try:
        user_id = force_str(urlsafe_base64_decode(uid))
        user = User.objects.get(pk=user_id, is_active=True)
    except (TypeError, ValueError, OverflowError, User.DoesNotExist):
        return None
    if not user.has_usable_password():
        return None
    if not default_token_generator.check_token(user, token):
        return None
    return user


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        return value.strip().lower()


class PasswordResetTokenSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()

    def validate(self, attrs):
        user = resolve_reset_user(attrs.get("uid"), attrs.get("token"))
        if user is None:
            raise serializers.ValidationError({"detail": "This reset link is invalid or has expired. Please request a new one."})
        attrs["user"] = user
        return attrs


class PasswordResetConfirmSerializer(PasswordResetTokenSerializer):
    new_password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        # Verify the token BEFORE checking password rules so invalid tokens can't probe user similarity rules.
        attrs = super().validate(attrs)
        try:
            validate_password(attrs["new_password"], attrs["user"])
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": list(exc.messages)})
        return attrs
