from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


def campos(modelo):
    return [
        migrations.AddField(model_name=modelo, name='analisis_ia', field=models.JSONField(blank=True, null=True)),
        migrations.AddField(model_name=modelo, name='analisis_ia_en', field=models.DateTimeField(blank=True, null=True)),
        migrations.AddField(model_name=modelo, name='analisis_ia_huella', field=models.CharField(blank=True, max_length=64)),
    ]


class Migration(migrations.Migration):

    dependencies = [
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
        ('demandas', '0005_aprobacion'),
    ]

    operations = campos('demanda') + campos('contestaciondemanda') + [
        migrations.CreateModel(
            name='UsoIA',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('fecha', models.DateField()),
                ('cantidad', models.PositiveIntegerField(default=0)),
                ('usuario', models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name='usos_ia', to=settings.AUTH_USER_MODEL)),
            ],
            options={'unique_together': {('usuario', 'fecha')}},
        ),
    ]
