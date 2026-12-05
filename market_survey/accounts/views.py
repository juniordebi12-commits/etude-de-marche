from django.conf import settings
from django.contrib.auth import get_user_model

from rest_framework import generics, permissions, status
from rest_framework.views import APIView
from rest_framework.response import Response

from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .serializers import (
    UserSerializer,
    RegisterSerializer,
    EmailOrUsernameTokenSerializer,
)


User = get_user_model()


class RegisterView(generics.CreateAPIView):

    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    authentication_classes = ()
    serializer_class = RegisterSerializer

    throttle_scope = "register"

    def create(self, request, *args, **kwargs):

        if not getattr(
            settings,
            "REGISTRATION_ENABLED",
            True,
        ):
            return Response(
                {
                    "detail": (
                        "Les inscriptions sont "
                        "temporairement fermées."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        return super().create(
            request,
            *args,
            **kwargs,
        )


class MeView(generics.RetrieveAPIView):

    serializer_class = UserSerializer
    permission_classes = (
        permissions.IsAuthenticated,
    )

    def get_object(self):
        return self.request.user

    def get(self, request, *args, **kwargs):

        from billing.models import BillingAccount

        user = request.user
        data = self.get_serializer(user).data

        billing = BillingAccount.objects.filter(
            user=user
        ).first()

        pilot_mode = getattr(
            settings,
            "PILOT_MODE",
            False,
        )

        free_exports = (
            pilot_mode
            and user.pk == settings.PILOT_OWNER_ID
        )

        data.update({
            "plan": billing.plan if billing else "free",
            "credits_balance": billing.balance if billing else 0,
            "pilot_mode": pilot_mode,
            "free_exports": free_exports,
        })

        return Response(data)


class EmailOrUsernameTokenView(
    TokenObtainPairView
):

    serializer_class = EmailOrUsernameTokenSerializer

    throttle_scope = "login"

    def post(self, request, *args, **kwargs):

        serializer = self.get_serializer(
            data=request.data
        )

        serializer.is_valid(
            raise_exception=True
        )

        user = serializer.validated_data["user"]

        token = TokenObtainPairSerializer.get_token(
            user
        )

        return Response({
            "refresh": str(token),
            "access": str(token.access_token),
        })


class LogoutView(APIView):

    permission_classes = (
        permissions.AllowAny,
    )

    authentication_classes = ()

    def post(self, request):

        if not isinstance(request.data, dict):
            return Response(
                {"detail": "Données invalides."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        refresh_token = request.data.get("refresh")

        if (
            not isinstance(refresh_token, str)
            or not refresh_token
        ):
            return Response(
                {
                    "detail": (
                        "Le jeton de renouvellement "
                        "est requis."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            token = RefreshToken(refresh_token)
            token.blacklist()

        except TokenError:
            return Response(
                {
                    "detail": (
                        "Jeton invalide ou expiré."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )