from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.core"
    verbose_name = "Site Ayarları"

    def ready(self):
        # Register the project-wide ImageField optimization hooks once Django's
        # app registry is fully populated.
        from common import image_optimization  # noqa: F401
