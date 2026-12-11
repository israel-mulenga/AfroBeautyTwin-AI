from uuid import UUID
from typing import Literal
from pydantic import BaseModel, Field


class FeedbackSubmitted(BaseModel):
    type: Literal["feedback_submitted"] = "feedback_submitted"
    client_id: UUID
    product_id: str
    order_id: UUID | None = None
    rating: int = Field(ge=1, le=5)
    irritation: bool = False
    comment: str | None = None