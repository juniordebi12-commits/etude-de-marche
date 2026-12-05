# survey/api_views.py
import json
import logging
from django.db import IntegrityError

from rest_framework import viewsets, permissions, status
from rest_framework.decorators import api_view, permission_classes, action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticatedOrReadOnly, IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from django.db.models import Count
from django.db import transaction
from django.utils import timezone
from datetime import timedelta

from django.contrib.auth import get_user_model

from .models import Survey, Response as SurveyResponse, Respondent, Question, Choice
from .serializers import (
    SurveySerializer,
    PublicSurveySerializer,
    PublishSurveySerializer,
    ResponseSerializer,
    RespondentSerializer,
    RespondentSyncSerializer,
)
from rest_framework.parsers import JSONParser, MultiPartParser, FormParser

logger = logging.getLogger(__name__)
User = get_user_model()


# Permission: owner can edit/delete, others read-only
class IsOwnerOrReadOnly(permissions.BasePermission):
    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return getattr(obj, "owner", None) == request.user


class SurveyViewSet(viewsets.ModelViewSet):
    queryset = Survey.objects.all().prefetch_related("questions__choices")
    serializer_class = SurveySerializer
    permission_classes = [IsAuthenticated, IsOwnerOrReadOnly]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["owner"]

    # allow JSON + multipart (for image upload)
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    
    def get_queryset(self):
        user = self.request.user

        qs = Survey.objects.all().prefetch_related(
            "questions__choices"
        )

        # Administrateur : toutes les enquêtes.
        if user.is_authenticated and (
            user.is_staff or user.is_superuser
        ):
            return qs

        # Utilisateur connecté : ses propres enquêtes.
        if user.is_authenticated:
            return qs.filter(owner=user)

        # Visiteur : accès individuel au questionnaire.

        # Aucun accès public à la liste des enquêtes.
        return qs.none()


    def get_serializer(self, *args, **kwargs):
        """
        Décode les questions envoyées dans un formulaire multipart
        lors de l'upload d'une image.
        """
        data = kwargs.get("data")

        if data is not None:
            raw_questions = data.get("questions")

            if isinstance(raw_questions, str):
                try:
                    questions = json.loads(raw_questions)

                    # QueryDict ne gère pas correctement les objets imbriqués.
                    # On le convertit en dictionnaire standard avant de remettre
                    # la liste de questions décodée.
                    normalized_data = {
                        key: data.get(key)
                        for key in data.keys()
                        if key != "questions"
                    }

                    normalized_data["questions"] = questions
                    kwargs["data"] = normalized_data

                except json.JSONDecodeError:
                    logger.warning(
                        "Impossible de décoder les questions envoyées avec l'image."
                    )

        return super().get_serializer(*args, **kwargs)

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)

    @transaction.atomic
    def perform_update(self, serializer):
        locked = Survey.objects.select_for_update().get(pk=serializer.instance.pk)
        serializer.instance = locked
        serializer.save()

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def publish(self, request, pk=None):
        survey = Survey.objects.select_for_update().get(pk=self.get_object().pk)
        if survey.status == Survey.STATUS_CLOSED:
            return Response({"detail": "Enquête clôturée."}, status=409)
        if survey.status == Survey.STATUS_PUBLISHED:
            return Response(self.get_serializer(survey).data)
        if not survey.questions.exists():
            return Response({"detail": "Ajoutez au moins une question."}, status=400)
        publication = PublishSurveySerializer(data=request.data)
        publication.is_valid(raise_exception=True)
        survey.interviewer_name = (
            publication.validated_data.get("interviewer_name", "")
            or survey.interviewer_name
            or survey.owner.username
        )
        survey.status = Survey.STATUS_PUBLISHED
        survey.save(update_fields=["interviewer_name", "status", "updated_at"])
        return Response(self.get_serializer(survey).data)

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def close(self, request, pk=None):
        survey = Survey.objects.select_for_update().get(pk=self.get_object().pk)
        if survey.status == Survey.STATUS_DRAFT:
            return Response({"detail": "Enquête non publiée."}, status=409)
        survey.status = Survey.STATUS_CLOSED
        survey.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(survey).data)

    @action(detail=True, methods=["get"], permission_classes=[IsAuthenticated])
    def summary(self, request, pk=None):
        survey = self.get_object()
        serializer = self.get_serializer(survey)
        return Response(serializer.data)


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def public_survey(request, public_id):
    survey = Survey.objects.filter(
        public_id=public_id, status=Survey.STATUS_PUBLISHED
    ).prefetch_related("questions__choices").first()
    if survey is None:
        return Response({"detail": "Enquête indisponible."}, status=404)
    response = Response(PublicSurveySerializer(survey, context={"request": request}).data)
    response["Cache-Control"] = "no-store"
    return response


class RespondentViewSet(viewsets.ModelViewSet):
    """
    Gestion des répondants.
    Un utilisateur normal ne voit que les répondants de ses propres enquêtes.
    """

    http_method_names = ["get", "delete", "head", "options"]
    serializer_class = RespondentSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["survey"]

    def get_queryset(self):
        user = self.request.user

        queryset = Respondent.objects.select_related("survey").all()

        if user.is_authenticated and (user.is_staff or user.is_superuser):
            return queryset

        if user.is_authenticated:
            return queryset.filter(survey__owner=user)

        return queryset.none()

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        return super().destroy(request, *args, **kwargs)


class ResponseViewSet(viewsets.ModelViewSet):
    """
    Lecture et suppression privées. Collecte via mobile/sync uniquement.
    """
    queryset = SurveyResponse.objects.select_related("respondent", "question").prefetch_related(
        "selected_choices"
    )
    http_method_names = ["get", "delete", "head", "options"]
    serializer_class = ResponseSerializer
    permission_classes = [IsAuthenticated]
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["respondent", "question"]

    
    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user

        # Aucun accès anonyme aux réponses.
        if not user.is_authenticated:
            return qs.none()

        # Isolation des données par propriétaire.
        if not (user.is_staff or user.is_superuser):
            qs = qs.filter(
                question__survey__owner=user,
                respondent__survey__owner=user,
            )

        survey_id = self.request.query_params.get("survey")

        if survey_id:
            qs = qs.filter(question__survey_id=survey_id)

        return qs


# ---------- utilitaire detection admin ----------
def is_admin_flag(user):
    """
    Return True if user should be considered admin by frontend.
    Checks: role=='admin', is_admin, isAdmin, is_staff, is_superuser.
    """
    if not user:
        return False
    role = getattr(user, "role", None)
    if role and str(role).strip().lower() == "admin":
        return True
    if getattr(user, "is_admin", False) is True:
        return True
    if getattr(user, "isAdmin", False) is True:
        return True
    if getattr(user, "is_staff", False) is True:
        return True
    if getattr(user, "is_superuser", False) is True:
        return True
    return False


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def me_view(request):
    """
    Return a small user object for the frontend, including admin flags.
    """
    user = request.user
    return Response(
        {
            "id": user.id,
            "username": user.username,
            "email": user.email or "",
            "is_staff": bool(user.is_staff),
            "is_superuser": bool(user.is_superuser),
            "is_admin": bool(user.is_staff or user.is_superuser or getattr(user, "is_admin", False)),
        },
        status=status.HTTP_200_OK,
    )


@api_view(["GET"])
@permission_classes([IsAuthenticated])
def dashboard_summary(request):
    user = request.user

    # Un administrateur peut voir toutes les enquêtes.
    if user.is_staff or user.is_superuser:
        surveys = Survey.objects.all()
    else:
        surveys = Survey.objects.filter(owner=user)

    available_surveys = list(
        surveys.order_by("title").values("id", "title")
    )

    survey_id = request.query_params.get("survey_id")

    if survey_id and survey_id != "all":
        surveys = surveys.filter(id=survey_id)

# Important : cette ligne doit être hors du if.
# Elle fonctionne donc pour une enquête ou pour toutes les enquêtes.
    survey_ids = list(surveys.values_list("id", flat=True))
    # Liste des enquêteurs disponibles pour la ou les enquêtes sélectionnées.
    available_interviewers = list(
        Respondent.objects.filter(survey_id__in=survey_ids)
        .exclude(interviewer_name__isnull=True)
        .exclude(interviewer_name__exact="")
        .values_list("interviewer_name", flat=True)
        .distinct()
        .order_by("interviewer_name")
    )

    # Filtres optionnels : période et enquêteur.
    date_from = request.query_params.get("from")
    date_to = request.query_params.get("to")
    interviewer_name = request.query_params.get("interviewer")

    respondents_qs = Respondent.objects.filter(survey_id__in=survey_ids)
    responses_qs = SurveyResponse.objects.filter(
        question__survey_id__in=survey_ids,
        respondent__survey_id__in=survey_ids,
    )

    if interviewer_name:
        respondents_qs = respondents_qs.filter(
            interviewer_name=interviewer_name
        )
        responses_qs = responses_qs.filter(
            respondent__interviewer_name=interviewer_name
        )

    if date_from:
        respondents_qs = respondents_qs.filter(created_at__date__gte=date_from)
        responses_qs = responses_qs.filter(created_at__date__gte=date_from)

    if date_to:
        respondents_qs = respondents_qs.filter(created_at__date__lte=date_to)
        responses_qs = responses_qs.filter(created_at__date__lte=date_to)

    total_surveys = surveys.count()
    total_respondents = respondents_qs.count()
    total_responses = responses_qs.count()
    

    # Nombre de questions par enquête, pour calculer le taux de complétion.
    question_counts = {
        item["survey_id"]: item["total"]
        for item in Question.objects.filter(
            survey_id__in=survey_ids
        ).values("survey_id").annotate(
            total=Count("id")
        )
    }

    expected_answers = sum(
        question_counts.get(respondent.survey_id, 0)
        for respondent in respondents_qs.only("survey_id")
    )

    completion_rate = (
        round((total_responses / expected_answers) * 100, 1)
        if expected_answers
        else 0
    )

    # Répartition des réponses et répondants par enquête.
    responses_per_survey = {
        item["question__survey_id"]: item["total"]
        for item in responses_qs.values(
            "question__survey_id"
        ).annotate(
            total=Count("id")
        )
    }

    respondents_per_survey = {
        item["survey_id"]: item["total"]
        for item in respondents_qs.values(
            "survey_id"
        ).annotate(
            total=Count("id")
        )
    }

    surveys_data = []

    for survey in surveys.order_by("-updated_at"):
        response_count = responses_per_survey.get(survey.id, 0)
        respondent_count = respondents_per_survey.get(survey.id, 0)
        question_count = question_counts.get(survey.id, 0)

        expected_for_survey = respondent_count * question_count

        survey_completion = (
            round((response_count / expected_for_survey) * 100, 1)
            if expected_for_survey
            else 0
        )

        surveys_data.append({
            "id": survey.id,
            "title": survey.title,
            "description": survey.description or "",
            "responses": response_count,
            "respondents": respondent_count,
            "questions": question_count,
            "completion_rate": survey_completion,
            "created_at": timezone.localtime(
                survey.created_at
            ).strftime("%d/%m/%Y"),
            "updated_at": timezone.localtime(
                survey.updated_at
            ).strftime("%d/%m/%Y %H:%M"),
        })

    top_surveys = sorted(
        surveys_data,
        key=lambda survey: survey["responses"],
        reverse=True,
    )[:10]

    active_surveys = sum(
        1 for survey in surveys_data if survey["respondents"] > 0
    )

    # Répartition par enquêteur.
    interviewer_stats = []

    interviewer_data = respondents_qs.values(
        "interviewer_name"
    ).annotate(
        respondents=Count("id")
    ).order_by("-respondents")

    for item in interviewer_data:
        interviewer_stats.append({
            "name": item["interviewer_name"] or "Non renseigné",
            "respondents": item["respondents"],
        })

    # Activité sur les 30 derniers jours.
    thirty_days_ago = timezone.now() - timedelta(days=30)

    activity_data = respondents_qs.filter(
        created_at__gte=thirty_days_ago
    ).extra(
        {"day": "DATE(created_at)"}
    ).values(
        "day"
    ).annotate(
        respondents=Count("id")
    ).order_by("day")

    daily_activity = []

    for item in activity_data:
        day = item["day"]

        daily_activity.append({
            "date": str(day),
            "respondents": item["respondents"],
        })

    surveys_without_responses = [
        {
            "id": survey["id"],
            "title": survey["title"],
        }
        for survey in surveys_data
        if survey["respondents"] == 0
    ][:5]

    return Response(
        {
            # Compatibilité avec ton dashboard actuel
            "total_surveys": total_surveys,
            "total_responses": total_responses,
            "top_surveys": top_surveys,
            "available_surveys": available_surveys,
            "available_interviewers": available_interviewers,

            # Nouveaux indicateurs
            "total_respondents": total_respondents,
            "active_surveys": active_surveys,
            "completion_rate": completion_rate,
            "interviewer_stats": interviewer_stats,
            "daily_activity": daily_activity,
            "surveys_without_responses": surveys_without_responses,
        },
        status=status.HTTP_200_OK,
    )



@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def mobile_sync_respondent(request):

    try:
        with transaction.atomic():

            ser = RespondentSyncSerializer(data=request.data)

            if not ser.is_valid():
                return Response(
                    ser.errors,
                    status=status.HTTP_400_BAD_REQUEST
                )

            data = ser.validated_data

            client_uuid = data["client_uuid"]
            survey_id = data["survey_id"]
            updated_at_local = data["updated_at_local"]
            participant_name = data.get("participant_name", "")
            answers_payload = data["answers"]

            survey = Survey.objects.select_for_update().filter(id=survey_id).first()

            if survey is None:
                return Response(
                    {
                        "code": "SURVEY_NOT_FOUND",
                        "detail": "Enquête introuvable."
                    },
                    status=status.HTTP_404_NOT_FOUND
                )

            auto_interviewer_name = (
                survey.interviewer_name or survey.owner.username
            )

            respondent, created = (
                Respondent.objects
                .select_for_update()
                .get_or_create(
                    client_uuid=client_uuid,
                    defaults={
                        "survey": survey,
                        "interviewer_name": auto_interviewer_name,
                        "participant_name": participant_name,
                        "created_by": survey.owner,
                        "status": "synced",
                        "updated_at_local": updated_at_local,
                        "last_synced_at": timezone.now(),
                    }
                )
            )

            # Empêcher la réutilisation d'un UUID
            # dans une autre enquête.
            if respondent.survey_id != survey.id:
                return Response(
                    {
                        "code": "UUID_CONFLICT",
                        "detail": "Identifiant déjà utilisé."
                    },
                    status=status.HTTP_409_CONFLICT
                )

            if not created:
                return Response(
                    {"detail": "Interview déjà enregistrée.",
                     "code": "ALREADY_SYNCED",
                     "client_uuid": str(client_uuid),
                     "interviewer_assigned": respondent.interviewer_name},
                    status=status.HTTP_200_OK,
                )

            # Chargement groupé des questions.
            questions = {
                q.id: q
                for q in Question.objects.filter(
                    survey=survey
                ).prefetch_related("choices")
            }

            for ans in answers_payload:

                question = questions.get(ans["question_id"])

                if question is None:
                    transaction.set_rollback(True)

                    return Response(
                        {
                            "code": "INVALID_QUESTION",
                            "detail": "Une question n'existe plus."
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                selected_ids = ans.get("selected_choices", [])

                choices = [
                    choice
                    for choice in question.choices.all()
                    if choice.id in selected_ids
                ]

                if len(choices) != len(selected_ids):
                    transaction.set_rollback(True)

                    return Response(
                        {
                            "code": "INVALID_CHOICES",
                            "detail": "Certains choix sont invalides."
                        },
                        status=status.HTTP_400_BAD_REQUEST
                    )

                answer_obj = SurveyResponse.objects.create(
                    respondent=respondent,
                    question=question,
                    answer_text=ans.get("answer_text", "") or "",
                    created_by=survey.owner,
                )

                if choices:
                    answer_obj.selected_choices.set(choices)

            return Response(
                {
                    "detail": "Synchronisation réussie.",
                    "code": "SYNC_SUCCESS",
                    "respondent_id": respondent.id,
                    "client_uuid": str(respondent.client_uuid),
                    "interviewer_assigned": auto_interviewer_name,
                    "created": created,
                },
                status=status.HTTP_200_OK
            )

    except IntegrityError:
        logger.exception("Conflit pendant la synchronisation")

        return Response(
            {
                "code": "SYNC_CONFLICT",
                "detail": "Conflit de synchronisation. Réessayez."
            },
            status=status.HTTP_409_CONFLICT
        )
