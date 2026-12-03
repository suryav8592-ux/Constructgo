from django.db import migrations, models

import vehicles.storage


class Migration(migrations.Migration):

    dependencies = [
        ('vehicles', '0002_vehicle_daily_rate_photo_url'),
    ]

    operations = [
        migrations.AddField(
            model_name='vehicle',
            name='photo',
            field=models.FileField(blank=True, upload_to='vehicles/photos/'),
        ),
        migrations.AddField(
            model_name='vehicle',
            name='document',
            field=models.FileField(
                blank=True,
                storage=vehicles.storage.PrivateVehicleDocumentStorage(),
                upload_to='vehicles/documents/',
            ),
        ),
    ]
