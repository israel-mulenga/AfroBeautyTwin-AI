from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field


# Schémas Retour Client (Feedback)

class FeedbackCreateRequest(BaseModel):
    client_id: UUID
    product_id: str
    order_id: UUID | None = None
    rating: int = Field(ge=1, le=5)
    irritation: bool = False
    comment: str | None = None


class FeedbackResponse(BaseModel):
    feedback_id: int
    twin_version: int
    new_exclusions: list[dict[str, str]]
    message: str