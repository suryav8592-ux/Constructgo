from django.db import migrations, models


def promote_admin_users(apps, schema_editor):
    User = apps.get_model('accounts', 'User')
    User.objects.filter(role='ADMIN').update(
        is_staff=True,
        is_superuser=True,
        role='CUSTOMER',
    )


class Migration(migrations.Migration):

    dependencies = [
        ('accounts', '0001_initial'),
    ]

    operations = [
        migrations.RunPython(
            promote_admin_users,
            migrations.RunPython.noop,
        ),
        migrations.AlterField(
            model_name='user',
            name='role',
            field=models.CharField(
                choices=[('CUSTOMER', 'Customer'), ('OWNER', 'Vehicle Owner')],
                default='CUSTOMER',
                max_length=20,
            ),
        ),
    ]
