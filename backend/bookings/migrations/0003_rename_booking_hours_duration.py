from django.db import migrations


class Migration(migrations.Migration):

    dependencies = [
        ('bookings', '0002_booking_rental_unit_review'),
    ]

    operations = [
        migrations.RenameField(
            model_name='booking',
            old_name='hours',
            new_name='duration',
        ),
    ]
