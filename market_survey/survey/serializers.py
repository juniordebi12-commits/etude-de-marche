# survey/serializers.py
from django.db import transaction
from rest_framework import serializers
from .models import Survey, Question, Choice, Response, Respondent
from cloudinary.models import CloudinaryField
from decimal import Decimal, InvalidOperation

# -------------------------
# Choice / Question / Survey
# -------------------------
class ChoiceSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)

    class Meta:
        model = Choice
        fields = ["id", "text"]


class QuestionSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False)

    choices = ChoiceSerializer(
        many=True,
        required=False
    )

    max_choices = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=1,
        default=None,
    )

    class Meta:
        model = Question
        fields = [
            "id",
            "text",
            "question_type",
            "order",
            "choices",
            "max_choices",
        ]

    def validate(self, attrs):
        qtype = attrs.get("question_type", "text")
        choices = attrs.get("choices", [])
        limit = attrs.get("max_choices")

        if qtype != "multiple":
            attrs["max_choices"] = None
            return attrs

        if limit is not None and limit > len(choices):
            raise serializers.ValidationError({
                "max_choices": (
                    "La limite ne peut pas dépasser "
                    "le nombre de choix disponibles."
                )
            })

        return attrs


class SurveySerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(many=True, required=False)
    owner = serializers.ReadOnlyField(source="owner.username")
    has_responses = serializers.SerializerMethodField()
    interviewer_name = serializers.SerializerMethodField()

    def get_interviewer_name(self, obj):
        return obj.interviewer_name or obj.owner.username
    # Champ image (upload + URL)
    image = serializers.ImageField(required=False, allow_null=True)

    class Meta:
        model = Survey
        fields = [
    "id",
    "title",
    "description",
    "thank_you_message",
    "image",
    "owner",
    "interviewer_name",
    "created_at",
    "updated_at",
    "public_id",
    "status",
    "has_responses",
    "questions",
]
        read_only_fields = ["public_id", "status"]

    def get_has_responses(self, obj):
        return obj.respondents.exists()

    def validate_questions(self, value):
        if value is None:
            return value
        if not isinstance(value, list):
            raise serializers.ValidationError("questions doit être une liste.")
        for i, q in enumerate(value):
            text = q.get("text")
            if not text or not str(text).strip():
                raise serializers.ValidationError(
                    {f"questions[{i}].text": "Texte de question requis."}
                )
            qtype = q.get("question_type", "text")
            if qtype in ("single", "multiple"):
                choices = q.get("choices", [])
                if not choices or len(
                    [c for c in choices if c.get("text") and str(c.get("text")).strip()]
                ) == 0:
                    raise serializers.ValidationError(
                        {
                            f"questions[{i}].choices": "Au moins un choix requis pour ce type de question."
                        }
                    )
        return value

    def _create_or_update_choice(self, question, choice_data):
        cid = choice_data.get("id")
        # safe coercion
        try:
            cid = int(cid) if cid is not None else None
        except (ValueError, TypeError):
            cid = None

        text = (choice_data.get("text") or "").strip()
        if not text:
            raise serializers.ValidationError({"choices": "Texte du choix invalide."})
        if cid:
            try:
                c = Choice.objects.get(id=cid, question=question)
                c.text = text
                c.save()
                return c
            except Choice.DoesNotExist:
                return Choice.objects.create(question=question, text=text)
        else:
            return Choice.objects.create(question=question, text=text)
    def create(self, validated_data):
        questions_data = validated_data.pop("questions", [])
        with transaction.atomic():
            survey = Survey.objects.create(**validated_data)
            for i, qd in enumerate(questions_data):
                choices = qd.pop("choices", [])
                question = Question.objects.create(
                    survey=survey,
                    order=qd.get("order", i),
                    text=qd.get("text", ""),
                    question_type=qd.get("question_type", "text"),
                    max_choices=qd.get("max_choices"),
                )
                for cd in choices:
                    self._create_or_update_choice(question, cd)
        return survey

    def update(self, instance, validated_data):
        questions_data = validated_data.pop("questions", None)

        if instance.status != Survey.STATUS_DRAFT or instance.respondents.exists():
            questions_data = None

        with transaction.atomic():
            # champs simples
            instance.title = validated_data.get("title", instance.title)
            instance.description = validated_data.get(
                "description", instance.description
            )
            instance.thank_you_message = validated_data.get(
                "thank_you_message", instance.thank_you_message
            )   

            # 🆕 gérer l'image : possibilité de mettre à jour ou de la laisser telle quelle
            if "image" in validated_data:
                instance.image = validated_data.get("image")

            instance.save()

            # gestion des questions
            if questions_data is not None:
                keep_q_ids = [q.get("id") for q in questions_data if q.get("id")]
                for old_q in list(instance.questions.all()):
                    if old_q.id not in keep_q_ids:
                        old_q.delete()

                for i, qd in enumerate(questions_data):
                    choices = qd.pop("choices", [])
                    qid = qd.get("id")
                    if qid:
                        try:
                            qobj = Question.objects.get(id=qid, survey=instance)
                            qobj.text = qd.get("text", qobj.text)
                            qobj.question_type = qd.get(
                                "question_type", qobj.question_type
                            )
                            qobj.order = qd.get("order", i)
                            qobj.max_choices = qd.get("max_choices")        
                            qobj.save()

                            # on remplace les choix par ceux fournis
                            qobj.choices.all().delete()
                            for cd in choices:
                                self._create_or_update_choice(qobj, cd)
                        except Question.DoesNotExist:
                            qobj = Question.objects.create(
                                survey=instance,
                                order=qd.get("order", i),
                                text=qd.get("text", ""),
                                question_type=qd.get("question_type", "text"),
                                max_choices=qd.get("max_choices"),
                            )
                            for cd in choices:
                                self._create_or_update_choice(qobj, cd)
                    else:
                        qobj = Question.objects.create(
                            survey=instance,
                            order=qd.get("order", i),
                            text=qd.get("text", ""),
                            question_type=qd.get("question_type", "text"),
                            max_choices=qd.get("max_choices"),
                        )
                        for cd in choices:
                            self._create_or_update_choice(qobj, cd)

        return instance


# -------------------------
# Respondent serializer
# -------------------------
class PublishSurveySerializer(serializers.Serializer):
    interviewer_name = serializers.CharField(
        max_length=150, required=False, allow_blank=True, trim_whitespace=True
    )


class PublicSurveySerializer(serializers.ModelSerializer):
    questions = QuestionSerializer(many=True, read_only=True)
    image = serializers.ImageField(read_only=True)

    class Meta:
        model = Survey
        fields = [
            "public_id",
            "title",
            "description",
            "thank_you_message",
            "image",
            "questions",
        ]
        read_only_fields = fields


class RespondentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Respondent
        fields = ["id", "survey", "interviewer_name", "participant_name", "created_at"]
        read_only_fields = fields


class ResponseSerializer(serializers.ModelSerializer):
    survey_id = serializers.IntegerField(source="question.survey_id", read_only=True)
    respondent = RespondentSerializer(read_only=True)
    selected_choices = serializers.PrimaryKeyRelatedField(many=True, read_only=True)

    class Meta:
        model = Response
        fields = ["id", "respondent", "question", "survey_id", "answer_text", "selected_choices", "created_at"]
        read_only_fields = fields


# -------------------------
# Serializers dédiés à la synchro mobile (offline)
# -------------------------

class AnswerSyncSerializer(serializers.Serializer):
    question_id = serializers.IntegerField(min_value=1)

    answer_text = serializers.CharField(
        max_length=20000,
        allow_blank=True,
        required=False,
        default="",
    )

    selected_choices = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        default=list,
    )


class RespondentSyncSerializer(serializers.Serializer):
    client_uuid = serializers.UUIDField()
    public_id = serializers.UUIDField()
    survey_id = serializers.IntegerField(min_value=1, required=False)

    # Le nom envoyé par un répondant est ignoré.

    participant_name = serializers.CharField(
        max_length=150,
        allow_blank=True,
        required=False,
        default="",
    )

    updated_at_local = serializers.DateTimeField()

    device_id = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
    )

    app_version = serializers.CharField(
        max_length=50,
        required=False,
        allow_blank=True,
    )

    answers = AnswerSyncSerializer(
        many=True,
        allow_empty=False,
    )

    def validate(self, attrs):
        answers = attrs["answers"]
        survey = Survey.objects.select_for_update().filter(
            public_id=attrs["public_id"]
        ).first()
        if survey is None or ("survey_id" in attrs and attrs["survey_id"] != survey.pk):
            raise serializers.ValidationError({"code": "SURVEY_NOT_FOUND"})
        attrs["survey_id"] = survey.pk
        survey_id = survey.pk
        if survey.status != Survey.STATUS_PUBLISHED:
            raise serializers.ValidationError({"code": "SURVEY_NOT_PUBLISHED"})

        questions = {
            q.id: q
            for q in Question.objects.filter(
                survey_id=survey_id
            ).prefetch_related("choices")
        }

        seen_questions = set()
        errors = []

        for index, answer in enumerate(answers):
            qid = answer["question_id"]
            question = questions.get(qid)

            if qid in seen_questions:
                errors.append({
                    "index": index,
                    "question_id": qid,
                    "detail": "Question dupliquée.",
                })
                continue

            seen_questions.add(qid)

            if question is None:
                errors.append({
                    "index": index,
                    "question_id": qid,
                    "detail": "Question introuvable.",
                })
                continue

            selected = answer["selected_choices"]
            text = answer["answer_text"].strip()

            valid_choices = {
                choice.id
                for choice in question.choices.all()
            }

            if (
                len(selected) != len(set(selected))
                or not set(selected).issubset(valid_choices)
            ):
                errors.append({
                    "index": index,
                    "detail": "Choix invalides ou dupliqués.",
                })
                continue

            qtype = question.question_type

            if qtype == "single":
                valid = len(selected) == 1

            elif qtype == "multiple":
                valid = (
                    len(selected) >= 1
                    and (
                        question.max_choices is None
                        or len(selected) <= question.max_choices
                    )
                )
                if question.max_choices is not None and len(selected) > question.max_choices:
                    errors.append({
                        "index": index,
                        "question_id": qid,
                        "detail": (
                            f"Nombre de choix sélectionnés ({len(selected)}) "
                            f"dépasse la limite autorisée ({question.max_choices})."
                        ),
                    })
                    continue    

            elif qtype == "number":
                try:
                    valid = (
                        not selected
                        and Decimal(text).is_finite()
                    )
                except InvalidOperation:
                    valid = False

            else:
                valid = bool(text) and not selected

            if not valid:
                errors.append({
                    "index": index,
                    "question_id": qid,
                    "detail": "Réponse incompatible avec la question.",
                })

        if errors:
            raise serializers.ValidationError({
                "code": "INVALID_ANSWERS",
                "answers": errors,
            })

        return attrs
