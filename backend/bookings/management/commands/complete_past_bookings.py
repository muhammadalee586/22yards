from datetime import datetime

from django.core.management.base import BaseCommand
from django.utils import timezone

from bookings.models import Booking


class Command(BaseCommand):
    help = 'Marks CONFIRMED bookings whose end datetime has passed as COMPLETED.'

    def handle(self, *args, **options):
        now_dt = timezone.localtime(timezone.now())
        tz = timezone.get_current_timezone()
        bookings_to_complete = Booking.objects.filter(status='CONFIRMED')
        count = 0

        for booking in bookings_to_complete:
            naive_end = datetime.combine(booking.end_date or booking.date, booking.end_time)
            end_dt = timezone.make_aware(naive_end, tz)
            if end_dt < now_dt:
                booking.status = 'COMPLETED'
                booking.save(update_fields=['status', 'updated_at'])
                count += 1

        self.stdout.write(self.style.SUCCESS(f'Successfully marked {count} bookings as COMPLETED.'))
