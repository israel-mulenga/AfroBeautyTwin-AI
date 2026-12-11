from typing import Literal
from uuid import UUID

from pydantic import BaseModel

class PurchaseRecorded(BaseModel):
    type: Literal["purchase_recorded"] = "purchase_recorded"
    client_id: UUID
    order_id: UUID
    product_ids: list[str]