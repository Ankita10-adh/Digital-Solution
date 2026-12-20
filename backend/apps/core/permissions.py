from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsDashboardUser(BasePermission):
    """Only active admins/editors can use the custom dashboard API."""

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.is_active and (u.is_superuser or u.role in ("admin", "editor")))


class IsAdminRole(BasePermission):
    """Admin-only actions (e.g. managing users)."""

    def has_permission(self, request, view):
        u = request.user
        return bool(u and u.is_authenticated and u.is_active and (u.is_superuser or u.role == "admin"))


class ReadOnly(BasePermission):
    def has_permission(self, request, view):
        return request.method in SAFE_METHODS
