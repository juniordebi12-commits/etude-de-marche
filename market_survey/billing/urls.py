from django.urls import path
from . import views

urlpatterns = [
    path("balance/", views.balance_view, name="billing_balance"),
    path("history/", views.history_view, name="billing_history"),
    path("consume/", views.consume_credits_view, name="billing_consume_credits"),
    path("purchase/", views.purchase_view, name="billing_purchase"),
    path("webhook/", views.webhook_view, name="billing_webhook"),
]