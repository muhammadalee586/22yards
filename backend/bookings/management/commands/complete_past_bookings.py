from datetime import datetime

from django.core.management.base import BaseCommand

from bookings.models import Booking
from bookings.time_utils import PKT_TZ, get_pkt_now


class Command(BaseCommand):
    help = 'Marks CONFIRMED bookings whose PKT end datetime has passed as COMPLETED.'

    def handle(self, *args, **options):
        now_pkt = get_pkt_now()
        bookings_to_complete = Booking.objects.filter(status='CONFIRMED')
        count = 0

        for booking in bookings_to_complete:
            end_dt = datetime.combine(booking.end_date or booking.date, booking.end_time, tzinfo=PKT_TZ)
            if end_dt < now_pkt:
                booking.status = 'COMPLETED'
                booking.save(update_fields=['status', 'updated_at'])
                count += 1

        self.stdout.write(self.style.SUCCESS(f'Successfully marked {count} bookings as COMPLETED.'))
