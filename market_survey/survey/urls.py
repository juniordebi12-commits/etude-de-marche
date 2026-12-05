from django.urls import path, include
from rest_framework import routers

from . import views
from .api_views import (
    SurveyViewSet,
    ResponseViewSet,
    RespondentViewSet,
    mobile_sync_respondent,
    dashboard_summary,
    public_survey,
)
from .openai_views import (
    chat_proxy,
    analyze_survey,
    analysis_history,
)

router = routers.DefaultRouter()

router.register(
    r"surveys", SurveyViewSet, basename="api-surveys"
)
router.register(
    r"responses", ResponseViewSet, basename="api-responses"
)
router.register(
    r"respondents", RespondentViewSet, basename="api-respondents"
)

urlpatterns = [
    # Exports professionnels
    path(
        "<int:survey_id>/export/excel/",
        views.export_survey_excel,
        name="export_survey_excel",
    ),
    path(
        "<int:survey_id>/export/pdf/",
        views.export_survey_pdf,
        name="export_survey_pdf",
    ),

    # Intelligence artificielle
    path(
        "api/openai/chat/",
        chat_proxy,
        name="api_openai_chat",
    ),
    path(
        "api/openai/analyze/<int:survey_id>/",
        analyze_survey,
        name="api_openai_analyze_survey",
    ),
    path(
        "api/openai/analyses/",
        analysis_history,
        name="api_openai_analysis_history",
    ),

    # Collecte et dashboard
    path(
        "api/mobile/sync/",
        mobile_sync_respondent,
        name="mobile_sync_respondent",
    ),
    path(
        "api/dashboard-summary/",
        dashboard_summary,
        name="dashboard_summary",
    ),

    path(
    "api/public/surveys/<uuid:public_id>/",
    public_survey,
    name="public_survey",
),
    # API REST
    path("api/", include(router.urls)),

]