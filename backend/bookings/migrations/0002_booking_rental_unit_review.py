from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ('bookings', '0001_initial'),
        ('vehicles', '0002_vehicle_daily_rate_photo_url'),
    ]

    operations = [
        migrations.AddField(
            model_name='booking',
            name='rental_unit',
            field=models.CharField(
                choices=[('HOUR', 'Per hour'), ('DAY', 'Per day')],
                default='HOUR',
                max_length=4,
            ),
        ),
        migrations.CreateModel(
            name='Review',
            fields=[
                ('id', models.AutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('rating', models.PositiveSmallIntegerField()),
                ('comment', models.TextField(blank=True)),
                ('created_at', models.DateTimeField(auto_now_add=True)),
                ('booking', models.OneToOneField(
                    on_delete=django.db.models.deletion.CASCADE,
                    related_name='review',
                    to='bookings.booking',
                )),
            ],
        ),
    ]
