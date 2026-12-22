from django.core.management.base import BaseCommand

from apps.loans.services import update_overdue_loans


class Command(BaseCommand):
    help = "Mark late installments and loans as overdue. Schedule once a day."

    def handle(self, *args, **options):
        self.stdout.write(f"Loans updated: {update_overdue_loans()}")
