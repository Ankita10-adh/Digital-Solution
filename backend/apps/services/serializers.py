from rest_framework import serializers

from .models import Service


class ServiceSerializer(serializers.ModelSerializer):
    feature_list = serializers.SerializerMethodField()

    class Meta:
        model = Service
        fields = [
            "id", "title", "slug", "short_description", "description", "features", "feature_list", "starting_price",
            "icon", "image", "is_active", "order", "created_at",
        ]
        read_only_fields = ["slug", "created_at"]

    def get_feature_list(self, obj):
        return [line.strip() for line in obj.features.splitlines() if line.strip()]
