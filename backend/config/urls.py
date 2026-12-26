from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import FileResponse, Http404, JsonResponse
from django.urls import include, path, re_path
from django.views.static import serve as serve_media
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView
from rest_framework.routers import SimpleRouter

from apps.accounts import views as acc
from apps.blog import views as blog
from apps.core import views as core
from apps.inquiries import views as inq
from apps.portal import views as portal
from apps.portfolio import views as pf
from apps.services import views as svc
from apps.team import views as team
from apps.testimonials import views as tm

public = SimpleRouter()
public.register("services", svc.PublicServiceViewSet, basename="services")
public.register("projects", pf.PublicProjectViewSet, basename="projects")
public.register("project-categories", pf.PublicProjectCategoryViewSet, basename="project-categories")
public.register("blog/posts", blog.PublicPostViewSet, basename="blog-posts")
public.register("blog/categories", blog.PublicBlogCategoryViewSet, basename="blog-categories")
public.register("blog/tags", blog.PublicTagViewSet, basename="blog-tags")
public.register("team", team.PublicTeamViewSet, basename="team")
public.register("testimonials", tm.PublicTestimonialViewSet, basename="testimonials")
public.register("faqs", core.PublicFAQViewSet, basename="faqs")

portal_router = SimpleRouter()
portal_router.register("requests", portal.CustomerRequestViewSet, basename="portal-requests")
portal_router.register("payments", portal.CustomerPaymentViewSet, basename="portal-payments")

dash = SimpleRouter()
dash.register("services", svc.AdminServiceViewSet, basename="admin-services")
dash.register("projects", pf.AdminProjectViewSet, basename="admin-projects")
dash.register("project-images", pf.AdminProjectImageViewSet, basename="admin-project-images")
dash.register("project-categories", pf.AdminProjectCategoryViewSet, basename="admin-project-categories")
dash.register("technologies", pf.AdminTechnologyViewSet, basename="admin-technologies")
dash.register("blog/posts", blog.AdminPostViewSet, basename="admin-blog-posts")
dash.register("blog/categories", blog.AdminBlogCategoryViewSet, basename="admin-blog-categories")
dash.register("blog/tags", blog.AdminTagViewSet, basename="admin-blog-tags")
dash.register("team", team.AdminTeamViewSet, basename="admin-team")
dash.register("testimonials", tm.AdminTestimonialViewSet, basename="admin-testimonials")
dash.register("inquiries", inq.AdminInquiryViewSet, basename="admin-inquiries")
dash.register("values", core.AdminValueViewSet, basename="admin-values")
dash.register("users", acc.UserViewSet, basename="admin-users")
dash.register("requests", portal.AdminRequestViewSet, basename="admin-requests")
dash.register("payments", portal.AdminPaymentViewSet, basename="admin-payments")
dash.register("staff", portal.StaffListViewSet, basename="admin-staff")
dash.register("faqs", core.AdminFAQViewSet, basename="admin-faqs")
dash.register("stats", core.AdminStatViewSet, basename="admin-stats")

urlpatterns = [
    path(settings.ADMIN_URL, admin.site.urls),  # Django admin kept as a hidden backup
    path("api/health/", core.health),
    path("api/auth/csrf/", core.csrf),
    path("api/auth/login/", acc.LoginView.as_view()),
    path("api/auth/register/", acc.RegisterView.as_view()),
    path("api/auth/profile/", acc.ProfileView.as_view()),
    path("api/auth/refresh/", acc.RefreshView.as_view()),
    path("api/auth/logout/", acc.LogoutView.as_view()),
    path("api/auth/me/", acc.MeView.as_view()),
    path("api/auth/change-password/", acc.ChangePasswordView.as_view()),
    path("api/auth/password-reset/", acc.PasswordResetRequestView.as_view()),
    path("api/auth/password-reset/validate/", acc.PasswordResetValidateView.as_view()),
    path("api/auth/password-reset/confirm/", acc.PasswordResetConfirmView.as_view()),
    path("api/settings/", core.PublicSettingsView.as_view()),
    path("api/contact/", inq.ContactView.as_view()),
    path("api/admin/settings/", core.AdminSettingsView.as_view()),
    path("api/admin/dashboard-stats/", core.DashboardStatsView.as_view()),
    path("api/admin/", include(dash.urls)),
    path("api/portal/", include(portal_router.urls)),
    path("api/", include(public.urls)),
]

if settings.DEBUG:
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
        path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
    ] + static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)


def spa(request, *args, **kwargs):
    """Hands every non-API URL to React when built together; returns API status JSON on split hosting."""
    index = settings.FRONTEND_DIST / "index.html"
    if not index.exists():
        if request.path == "/":
            return JsonResponse({"service": "Digital Solutions API", "status": "ok", "health": "/api/health/"})
        raise Http404("Frontend is hosted separately (e.g. on Vercel). API endpoints live under /api/.")
    return FileResponse(open(index, "rb"), content_type="text/html")


if not settings.DEBUG:
    # Uploads: fine for a demo, but cloud disks are wiped on redeploy. Use S3/R2 (AWS_* variables) for real use.
    if not settings.STORAGES["default"]["BACKEND"].endswith("S3Storage"):
        urlpatterns += [re_path(r"^media/(?P<path>.*)$", serve_media, {"document_root": settings.MEDIA_ROOT})]

urlpatterns += [re_path(r"^(?!api/|static/|media/).*$", spa)]
