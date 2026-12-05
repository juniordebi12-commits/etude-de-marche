
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    RegisterView,
    MeView,
    EmailOrUsernameTokenView,
    LogoutView,
)

urlpatterns = [
    path(
        "register/",
        RegisterView.as_view(),
        name="api_register",
    ),
    path(
        "token/",
        EmailOrUsernameTokenView.as_view(),
        name="token_obtain_pair",
    ),
    path(
        "token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),
    path(
        "me/",
        MeView.as_view(),
        name="api_me",
    ),
    path(
        "logout/",
        LogoutView.as_view(),
        name="api_logout",
    ),
]
