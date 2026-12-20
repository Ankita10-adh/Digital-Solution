from rest_framework import serializers

from .models import BlogCategory, BlogPost, Tag


class BlogCategorySerializer(serializers.ModelSerializer):
    post_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = BlogCategory
        fields = ["id", "name", "slug", "post_count"]
        read_only_fields = ["slug"]


class TagSerializer(serializers.ModelSerializer):
    class Meta:
        model = Tag
        fields = ["id", "name", "slug"]
        read_only_fields = ["slug"]


class PostListSerializer(serializers.ModelSerializer):
    category = BlogCategorySerializer(read_only=True)
    author_name = serializers.SerializerMethodField()
    reading_time = serializers.IntegerField(read_only=True)

    class Meta:
        model = BlogPost
        fields = ["id", "title", "slug", "excerpt", "cover_image", "category", "author_name", "published_at", "reading_time"]

    def get_author_name(self, obj):
        return (obj.author.get_full_name() or obj.author.username) if obj.author else ""


class PostDetailSerializer(PostListSerializer):
    tags = TagSerializer(many=True, read_only=True)

    class Meta(PostListSerializer.Meta):
        fields = PostListSerializer.Meta.fields + ["content", "tags", "meta_title", "meta_description", "views"]


class PostAdminSerializer(serializers.ModelSerializer):
    tags = serializers.PrimaryKeyRelatedField(many=True, queryset=Tag.objects.all(), required=False)

    class Meta:
        model = BlogPost
        fields = [
            "id", "title", "slug", "excerpt", "content", "cover_image", "category", "tags", "author", "status",
            "published_at", "meta_title", "meta_description", "views", "created_at", "updated_at",
        ]
        read_only_fields = ["slug", "author", "views", "created_at", "updated_at"]
