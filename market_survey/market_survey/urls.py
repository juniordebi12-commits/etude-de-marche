from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView
from django.views.decorators.cache import never_cache


urlpatterns = [
    # Authentification API
    path("api/auth/", include("accounts.urls")),

    # Facturation
    path("api/billing/", include("billing.urls")),

    # Feedback
    path("api/", include("feedback.urls")),

    # Enquêtes, collecte, IA et exports
    path("", include("survey.urls")),
]


# Administration et médias uniquement en développement
if settings.DEBUG:
    urlpatterns = [
        path("admin/", admin.site.urls),
    ] + urlpatterns

    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT,
    )


# Frontend React : toujours en dernière position
urlpatterns += [
    re_path(
        r"^(?!(?:api|admin|static|media|assets)(?:/|$))"
        r"(?!.*\.[^/]+$).*$",
        never_cache(
            TemplateView.as_view(template_name="index.html")
        ),
    ),
]