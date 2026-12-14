"""Central, storage-agnostic optimization for every Django ImageField."""

from __future__ import annotations

import io
import logging
import os
from dataclasses import dataclass
from pathlib import Path

from django.core.files.base import ContentFile
from django.db import models
from django.db.models.signals import post_save, pre_save
from PIL import Image, ImageOps

logger = logging.getLogger(__name__)

WEBP_QUALITY = 82
WEBP_METHOD = 6
MAX_LONG_EDGE = 1600
RESPONSIVE_WIDTHS = (400, 800)
SKIPPED_EXTENSIONS = {".svg"}


@dataclass(frozen=True)
class OptimizedImage:
    content: bytes
    filename: str
    width: int
    height: int
    original_size: int


def _has_alpha(image: Image.Image) -> bool:
    return image.mode in {"RGBA", "LA"} or (
        image.mode == "P" and "transparency" in image.info
    )


def _normalized_image(image: Image.Image) -> Image.Image:
    image = ImageOps.exif_transpose(image)
    return image.convert("RGBA" if _has_alpha(image) else "RGB")


def _webp_name(filename: str) -> str:
    return f"{os.path.splitext(filename)[0]}.webp"


def rendition_name(filename: str, width: int) -> str:
    stem, _ = os.path.splitext(filename)
    return f"{stem}-{width}w.webp"


def optimize_image(file_object, filename: str, *, force: bool = False) -> OptimizedImage | None:
    """Return optimized WebP bytes, or ``None`` when the upload must be kept."""
    suffix = Path(filename).suffix.lower()
    if suffix in SKIPPED_EXTENSIONS:
        return None

    file_object.seek(0)
    source = file_object.read()
    file_object.seek(0)

    with Image.open(io.BytesIO(source)) as opened:
        if opened.format == "GIF" and getattr(opened, "is_animated", False):
            return None

        width, height = opened.size
        if not force and suffix == ".webp" and max(width, height) <= MAX_LONG_EDGE:
            return None

        image = _normalized_image(opened)
        if max(image.size) > MAX_LONG_EDGE:
            image.thumbnail((MAX_LONG_EDGE, MAX_LONG_EDGE), Image.Resampling.LANCZOS)

        output = io.BytesIO()
        image.save(
            output,
            format="WEBP",
            quality=WEBP_QUALITY,
            method=WEBP_METHOD,
            lossless=False,
        )
        return OptimizedImage(
            content=output.getvalue(),
            filename=_webp_name(filename),
            width=image.width,
            height=image.height,
            original_size=len(source),
        )


def build_rendition(file_object, width: int) -> bytes | None:
    """Create a WebP rendition without ever enlarging the source image."""
    file_object.seek(0)
    source = file_object.read()
    file_object.seek(0)
    with Image.open(io.BytesIO(source)) as opened:
        if opened.format == "GIF" and getattr(opened, "is_animated", False):
            return None
        image = _normalized_image(opened)
        if image.width > width:
            target_height = max(1, round(image.height * width / image.width))
            image = image.resize((width, target_height), Image.Resampling.LANCZOS)
        output = io.BytesIO()
        image.save(output, format="WEBP", quality=WEBP_QUALITY, method=WEBP_METHOD)
        return output.getvalue()


def ensure_renditions(field_file) -> None:
    if not field_file or not field_file.name:
        return
    suffix = Path(field_file.name).suffix.lower()
    if suffix in SKIPPED_EXTENSIONS or suffix == ".gif":
        return

    storage = field_file.storage
    for width in RESPONSIVE_WIDTHS:
        target_name = rendition_name(field_file.name, width)
        if storage.exists(target_name):
            continue
        with storage.open(field_file.name, "rb") as source:
            content = build_rendition(source, width)
        if content:
            storage.save(target_name, ContentFile(content))


def _new_image_fields(instance):
    for field in instance._meta.concrete_fields:
        if not isinstance(field, models.ImageField):
            continue
        field_file = getattr(instance, field.attname, None)
        if field_file and not getattr(field_file, "_committed", True):
            yield field, field_file


def optimize_image_uploads(sender, instance, **kwargs):
    optimized_fields = set()
    for field, field_file in _new_image_fields(instance):
        optimized_fields.add(field.attname)
        try:
            optimized = optimize_image(field_file.file, field_file.name)
            if optimized:
                setattr(
                    instance,
                    field.attname,
                    ContentFile(optimized.content, name=optimized.filename),
                )
        except Exception:
            logger.exception(
                "Image optimization failed; preserving original upload (%s.%s)",
                instance._meta.label,
                field.name,
            )
    if optimized_fields:
        instance._optimized_image_fields = optimized_fields


def create_image_renditions(sender, instance, **kwargs):
    for field_name in getattr(instance, "_optimized_image_fields", set()):
        try:
            ensure_renditions(getattr(instance, field_name))
        except Exception:
            logger.exception(
                "Responsive rendition generation failed (%s.%s)",
                instance._meta.label,
                field_name,
            )


pre_save.connect(optimize_image_uploads, dispatch_uid="common.optimize_all_imagefields")
post_save.connect(create_image_renditions, dispatch_uid="common.renditions_all_imagefields")
