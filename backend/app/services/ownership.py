from typing import Any
from uuid import UUID

from fastapi import status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.exceptions import AppError


def ensure_owned_entity(
    db: Session,
    model: type[Any],
    entity_id: UUID | None,
    user_id: UUID,
    error_code: str,
    error_message: str,
    *,
    check_soft_delete: bool = True,
) -> Any | None:
    """Verify an optional foreign key references a record owned by `user_id`."""
    if entity_id is None:
        return None
    conditions = [model.id == entity_id, model.user_id == user_id]
    if check_soft_delete and hasattr(model, "deleted_at"):
        conditions.append(model.deleted_at.is_(None))
    record = db.scalar(select(model).where(*conditions))
    if record is None:
        raise AppError(
            code=error_code,
            message=error_message,
            status_code=status.HTTP_404_NOT_FOUND,
        )
    return record
