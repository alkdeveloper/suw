from __future__ import annotations

import io
import os

from django.apps import apps
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand
from django.db import models

from common.image_optimization import (
    RESPONSIVE_WIDTHS,
    build_rendition,
    optimize_image,
    rendition_name,
)


def human_size(value: int) -> str:
    return f"{value / (1024 * 1024):.2f} MB"


class Command(BaseCommand):
    help = "Optimize every populated ImageField and generate responsive WebP renditions."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true")
        parser.add_argument("--keep-originals", action="store_true")

    def handle(self, *args, **options):
        dry_run = options["dry_run"]
        keep_originals = options["keep_originals"]
        seen = set()
        scanned = converted = skipped = failed = 0
        before_total = after_total = 0

        for model in apps.get_models():
            if model._meta.proxy or not model._meta.managed:
                continue
            image_fields = [
                field for field in model._meta.concrete_fields
                if isinstance(field, models.ImageField)
            ]
            if not image_fields:
                continue

            for instance in model._default_manager.only("pk", *[f.attname for f in image_fields]).iterator():
                for field in image_fields:
                    field_file = getattr(instance, field.attname, None)
                    if not field_file or not field_file.name:
                        continue
                    storage = field_file.storage
                    identity = (storage.__class__.__name__, field_file.name)
                    if identity in seen:
                        continue
                    seen.add(identity)
                    scanned += 1

                    try:
                        with storage.open(field_file.name, "rb") as source:
                            source_bytes = source.read()
                        optimized = optimize_image(
                            io.BytesIO(source_bytes), field_file.name, force=False
                        )
                        target_name = field_file.name
                        target_bytes = source_bytes
                        if optimized:
                            target_name = os.path.splitext(field_file.name)[0] + ".webp"
                            target_bytes = optimized.content
                            converted += 1
                        else:
                            skipped += 1

                        before_total += len(source_bytes)
                        after_total += len(target_bytes)
                        saving = human_size(len(source_bytes) - len(target_bytes))
                        self.stdout.write(
                            f"{model._meta.label}.{field.name} pk={instance.pk}: "
                            f"{human_size(len(source_bytes))} -> {human_size(len(target_bytes))} "
                            f"(save {saving}) {field_file.name}"
                        )

                        if dry_run:
                            continue

                        saved_name = field_file.name
                        if optimized:
                            saved_name = storage.save(target_name, ContentFile(target_bytes))
                            model._default_manager.filter(pk=instance.pk).update(
                                **{field.attname: saved_name}
                            )
                            if not keep_originals and saved_name != field_file.name:
                                storage.delete(field_file.name)

                        for width in RESPONSIVE_WIDTHS:
                            derivative = rendition_name(saved_name, width)
                            if storage.exists(derivative):
                                continue
                            rendition = build_rendition(io.BytesIO(target_bytes), width)
                            if rendition:
                                storage.save(derivative, ContentFile(rendition))
                    except Exception as exc:
                        failed += 1
                        self.stderr.write(
                            self.style.WARNING(
                                f"FAILED {model._meta.label}.{field.name} pk={instance.pk}: {exc}"
                            )
                        )

        self.stdout.write(
            self.style.SUCCESS(
                f"{'DRY RUN ' if dry_run else ''}complete: scanned={scanned}, "
                f"converted={converted}, skipped={skipped}, failed={failed}, "
                f"{human_size(before_total)} -> {human_size(after_total)}, "
                f"saved={human_size(before_total - after_total)}"
            )
        )
