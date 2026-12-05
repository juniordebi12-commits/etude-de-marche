from django.contrib.auth import get_user_model, authenticate
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.validators import UnicodeUsernameValidator
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.validators import UniqueValidator


User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    is_admin = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "is_staff",
            "is_superuser",
            "is_admin",
        )
        read_only_fields = fields

    def get_is_admin(self, obj):
        return bool(obj.is_staff or obj.is_superuser)


class RegisterSerializer(serializers.ModelSerializer):

    username = serializers.CharField(
        required=True,
        max_length=150,
        validators=[
            UnicodeUsernameValidator(
                message="Ce nom d'utilisateur contient des caractères non autorisés."
            ),
            UniqueValidator(
                queryset=User.objects.all(),
                message="Ce nom d'utilisateur est déjà utilisé.",
            ),
        ],
        error_messages={
            "required": "Veuillez renseigner votre nom d'utilisateur.",
            "blank": "Veuillez renseigner votre nom d'utilisateur.",
            "max_length": "Le nom d'utilisateur est trop long.",
        },
    )

    email = serializers.EmailField(
        required=True,
        max_length=254,
        error_messages={
            "required": "Veuillez renseigner votre adresse email.",
            "blank": "Veuillez renseigner votre adresse email.",
            "invalid": "Veuillez saisir une adresse email valide.",
            "max_length": "L'adresse email est trop longue.",
        },
    )

    password = serializers.CharField(
        write_only=True,
        required=True,
        trim_whitespace=False,
        max_length=128,
        error_messages={
            "required": "Veuillez renseigner votre mot de passe.",
            "blank": "Veuillez renseigner votre mot de passe.",
            "max_length": "Le mot de passe est trop long.",
        },
    )

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "password",
        )
        read_only_fields = ("id",)

    def validate_email(self, value):
        email = value.strip().lower()

        if User.objects.filter(
            email__iexact=email
        ).exists():
            raise serializers.ValidationError(
                "Un compte avec cet email existe déjà."
            )

        return email

    def validate(self, attrs):
        user = User(
            username=attrs["username"],
            email=attrs["email"],
        )

        try:
            validate_password(
                attrs["password"],
                user=user,
            )

        except DjangoValidationError as exc:

            messages = {
                "password_too_short": (
                    "Le mot de passe doit contenir "
                    "au moins 8 caractères."
                ),
                "password_too_common": (
                    "Ce mot de passe est trop courant."
                ),
                "password_entirely_numeric": (
                    "Le mot de passe ne peut pas "
                    "être uniquement numérique."
                ),
                "password_too_similar": (
                    "Le mot de passe ressemble trop "
                    "à vos informations personnelles."
                ),
            }

            errors = [
                messages.get(error.code, error.messages[0])
                for error in exc.error_list
            ]

            raise serializers.ValidationError({
                "password": errors
            })

        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            **validated_data
        )


class EmailOrUsernameTokenSerializer(
    serializers.Serializer
):

    username = serializers.CharField(
        max_length=254,
        error_messages={
            "required": "Veuillez renseigner votre email ou nom d'utilisateur.",
            "blank": "Veuillez renseigner votre email ou nom d'utilisateur.",
            "max_length": "Cet identifiant est trop long.",
        },
    )

    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        max_length=1024,
        error_messages={
            "required": "Veuillez renseigner votre mot de passe.",
            "blank": "Veuillez renseigner votre mot de passe.",
            "max_length": "Le mot de passe est trop long.",
        },
    )

    def validate(self, data):
        identifier = data["username"].strip()
        password = data["password"]

        error_message = (
            "Nom d'utilisateur, email "
            "ou mot de passe incorrect."
        )

        if "@" in identifier:
            try:
                account = User.objects.get(
                    email__iexact=identifier
                )
                identifier = account.username

            except (
                User.DoesNotExist,
                User.MultipleObjectsReturned,
            ):
                User().set_password(password)

                raise AuthenticationFailed(
                    error_message
                )

        user = authenticate(
            request=self.context.get("request"),
            username=identifier,
            password=password,
        )

        if not user or not user.is_active:
            raise AuthenticationFailed(
                error_message
            )

        data["user"] = user

        return data