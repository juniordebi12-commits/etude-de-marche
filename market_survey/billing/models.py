# billing/models.py
from django.db import models
from django.conf import settings
from django.utils import timezone
from django.db import transaction

User = settings.AUTH_USER_MODEL

class InsufficientBalanceError(ValueError):
    pass

class BillingAccount(models.Model):
    PLAN_FREE = "free"
    PLAN_PRO = "pro"
    PLAN_TEAM = "team"
    PLAN_CHOICES = [
        (PLAN_FREE, "Free"),
        (PLAN_PRO, "Pro"),
        (PLAN_TEAM, "Team"),
    ]

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="billing")
    plan = models.CharField(max_length=32, choices=PLAN_CHOICES, default=PLAN_FREE)
    balance = models.BigIntegerField(default=0)  # credits (integer)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # --- Basic account operations (existing) ---
    def deposit(self, credits, reason=None):
        credits = int(credits)

        if credits <= 0:
            raise ValueError("Le montant doit être positif.")

        with transaction.atomic():
            account = BillingAccount.objects.select_for_update().get(
                pk=self.pk
            )

            account.balance += credits
            account.save(update_fields=["balance", "updated_at"])

            Transaction.objects.create(
                account=account,
                amount=credits,
                type=Transaction.TYPE_DEPOSIT,
                note=reason,
            )

            self.balance = account.balance
            self.updated_at = account.updated_at

        return self.balance

    def withdraw(self, credits, reason=None):
        credits = int(credits)

        if credits <= 0:
            raise ValueError("Le montant doit être positif.")

        with transaction.atomic():
            account = BillingAccount.objects.select_for_update().get(
                pk=self.pk
            )

            if account.balance < credits:
                raise InsufficientBalanceError(
                    "Crédits insuffisants."
                )

            account.balance -= credits
            account.save(update_fields=["balance", "updated_at"])

            Transaction.objects.create(
                account=account,
                amount=-credits,
                type=Transaction.TYPE_WITHDRAWAL,
                note=reason,
            )

            self.balance = account.balance
            self.updated_at = account.updated_at

        return self.balance

    # --- New helper methods (A) ---
    def set_plan(self, plan_key, credits_included=0):
        if plan_key not in dict(self.PLAN_CHOICES):
            raise ValueError("Plan inconnu.")

        credits_included = int(credits_included)

        if credits_included < 0:
            raise ValueError("Montant de crédits invalide.")

        with transaction.atomic():
            account = BillingAccount.objects.select_for_update().get(
                pk=self.pk
            )

            account.plan = plan_key
            account.save(update_fields=["plan", "updated_at"])

            if credits_included > 0:
                account.deposit(
                    credits_included,
                    reason=f"plan_included:{plan_key}",
                )

            self.plan = account.plan
            self.balance = account.balance
            self.updated_at = account.updated_at

        return self

    @classmethod
    def ensure_for_user(cls, user):
        """
        Get or create a BillingAccount for a user.
        Returns (instance, created_bool) like get_or_create.
        """
        return cls.objects.get_or_create(user=user, defaults={"plan": cls.PLAN_FREE, "balance": 0})

    def get_balance(self):
        """Return current balance as int (0 if None)."""
        return int(self.balance or 0)

    def add_monthly_credits_if_needed(self, credits_amount):
        """
        Utility to add monthly included credits once. This is a simple helper;
        for production you may want to track last monthly grant to avoid duplicates.
        """
        if credits_amount and int(credits_amount) > 0:
            return self.deposit(int(credits_amount), reason="monthly_included")
        return self.balance

    def __str__(self):
        return f"{self.user.username} — {self.plan} — {self.balance} crédits"


class Transaction(models.Model):
    TYPE_DEPOSIT = "deposit"
    TYPE_WITHDRAWAL = "withdrawal"
    TYPE_CHOICES = [
        (TYPE_DEPOSIT, "Deposit"),
        (TYPE_WITHDRAWAL, "Withdrawal"),
    ]

    account = models.ForeignKey(BillingAccount, on_delete=models.CASCADE, related_name="transactions")
    amount = models.BigIntegerField()  # positive for deposit, negative for withdrawal
    type = models.CharField(max_length=32, choices=TYPE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    note = models.TextField(blank=True, null=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.account.user.username} {self.type} {self.amount} ({self.created_at:%Y-%m-%d %H:%M})"


class PurchaseRecord(models.Model):
    STATUS_PENDING = "pending"
    STATUS_COMPLETED = "completed"
    STATUS_FAILED = "failed"
    STATUS_CHOICES = [
        (STATUS_PENDING, "Pending"),
        (STATUS_COMPLETED, "Completed"),
        (STATUS_FAILED, "Failed"),
    ]

    billing = models.ForeignKey(BillingAccount, on_delete=models.CASCADE, related_name="purchases")
    pack_id = models.CharField(max_length=64, blank=True, null=True)   # ex: c1,c2 or usage:model
    credits = models.BigIntegerField(default=0)                        # crédits ajoutés (+) ou consommés (-)
    amount_cents = models.BigIntegerField(null=True, blank=True)       # montant en centimes (optionnel)
    currency = models.CharField(max_length=8, default="FCFA")
    provider = models.CharField(max_length=50, blank=True, null=True)  # ex: stripe, paystack, openai-proxy
    provider_data = models.JSONField(blank=True, null=True)            # info brute / webhook payload
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=STATUS_PENDING)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def mark_completed(self, amount_cents=None, provider_payment_id=None):
        with transaction.atomic():
            purchase = PurchaseRecord.objects.select_for_update().get(
                pk=self.pk
            )

            if purchase.status == self.STATUS_COMPLETED:
                self.refresh_from_db()
                return

            if purchase.status != self.STATUS_PENDING:
                raise ValueError("Cet achat ne peut pas être confirmé.")

            if amount_cents is not None:
                if amount_cents != purchase.amount_cents:
                    raise ValueError("Montant du paiement incorrect.")

            metadata = dict(purchase.provider_data or {})

            if provider_payment_id:
                metadata["provider_payment_id"] = provider_payment_id

            purchase.provider_data = metadata
            purchase.status = self.STATUS_COMPLETED

            purchase.save(
                update_fields=[
                    "provider_data",
                    "status",
                    "updated_at",
                ]
            )

            if purchase.credits > 0:
                purchase.billing.deposit(
                    purchase.credits,
                    reason=f"PurchaseRecord #{purchase.pk}",
                )

            self.refresh_from_db()


    def mark_failed(self, reason=None):
        with transaction.atomic():
            purchase = PurchaseRecord.objects.select_for_update().get(
                pk=self.pk
            )

            if purchase.status != self.STATUS_PENDING:
                self.refresh_from_db()
                return

            metadata = dict(purchase.provider_data or {})

            if reason:
                metadata["failure_reason"] = str(reason)

            purchase.provider_data = metadata
            purchase.status = self.STATUS_FAILED

            purchase.save(
                update_fields=[
                    "status",
                    "provider_data",
                    "updated_at",
                ]
            )

            self.refresh_from_db()

    def __str__(self):
        return f"Purchase #{self.pk} - {self.billing.user.username} - {self.credits} crédits - {self.status}"
