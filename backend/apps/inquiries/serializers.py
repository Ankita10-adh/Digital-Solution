import re

from rest_framework import serializers

from .models import Inquiry


class ContactSerializer(serializers.ModelSerializer):
    # Honeypot: real users never see/fill this field; bots do.
    website = serializers.CharField(write_only=True, required=False, allow_blank=True)
    captcha_token = serializers.CharField(write_only=True, required=False, allow_blank=True)

    class Meta:
        model = Inquiry
        fields = ["name", "email", "phone", "subject", "message", "website", "captcha_token"]
        extra_kwargs = {"phone": {"required": False}}

    def validate_name(self, v):
        v = v.strip()
        if len(v) < 2:
            raise serializers.ValidationError("Please enter your name.")
        return v

    def validate_phone(self, v):
        if v and not re.fullmatch(r"[+()\-\s\d]{7,20}", v):
            raise serializers.ValidationError("Enter a valid phone number.")
        return v

    def validate_message(self, v):
        v = v.strip()
        if len(v) < 10:
            raise serializers.ValidationError("Message must be at least 10 characters.")
        return v

    def validate(self, attrs):
        if attrs.get("website"):
            raise serializers.ValidationError("Spam detected.")
        return attrs


class InquirySerializer(serializers.ModelSerializer):
    class Meta:
        model = Inquiry
        fields = ["id", "name", "email", "phone", "subject", "message", "status", "ip_address", "created_at"]
        read_only_fields = ["name", "email", "phone", "subject", "message", "ip_address", "created_at"]
