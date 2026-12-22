import uuid

from django.db import transaction


@transaction.atomic
def create_numbered(model, field: str, prefix: str, **values):
    """Create a row whose public number derives from its primary key, so it is unique under concurrency."""
    obj = model(**values)
    setattr(obj, field, f"TMP-{uuid.uuid4().hex[:24]}")
    obj.save()
    setattr(obj, field, f"{prefix}-{obj.pk:06d}")
    obj.save(update_fields=[field])
    return obj
