import asyncio
import json
from pathlib import Path
from uuid import UUID

from app.core.database import AsyncSessionLocal, async_engine
from app.event import apply
# Enregistre tous les modeles : sans cela, ce script lance seul ne trouve pas Feedback, Order...
from app.models import (  # noqa: F401
    client_exclusion_row,
    client_twin_row,
    client_twin_version,
    feedback,
    jumeau_client,
    jumeau_commercial,
    jumeau_produit,
    twin_event,
)
from app.models.jumeau_client import Client
from app.models.jumeau_produit import ProductTwinRow
from app.shemas.event.product import ProductUpserted
from app.shemas.event.profile import ProfileCreated


DEMO_CLIENTS = {
    UUID("00000000-0000-4000-8000-000000000001"): {
        "display_name": "Aïcha",
        "hair_type": "4B",
        "porosity": "haute",
        "sensitive_skin": True,
        "goals": ["hydratation"],
        "budget_max": 20,
        "prefers_african_makers": True,
        "allergies": ["parfum"],
    },
    UUID("00000000-0000-4000-8000-000000000002"): {
        "display_name": "Mireille",
        "hair_type": "3C",
        "porosity": "moyenne",
        "sensitive_skin": False,
        "goals": ["definition"],
        "budget_max": 10,
        "prefers_african_makers": False,
        "allergies": [],
    },
}


async def seed_demo_data() -> None:
    catalog_path = Path(__file__).resolve().parents[2] / "data" / "catalog_sample.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))

    async with AsyncSessionLocal() as session:
        try:
            for product in catalog:
                if await session.get(ProductTwinRow, product["id"]):
                    continue
                await apply(
                    session,
                    ProductUpserted(
                        product_id=product["id"],
                        name=product["name"],
                        category=product["category"],
                        price=product["price"],
                        hair_types=product["hair_types"],
                        porosities=product["porosities"],
                        tags=product["tags"],
                        ingredients=product["ingredients"],
                        evidence=product["evidence"],
                        african_maker=product["african_maker"],
                        warnings=product["warnings"],
                        initial_stock=product["stock"],
                    ),
                )
                await session.flush()

            for client_id, profile in DEMO_CLIENTS.items():
                if await session.get(Client, client_id):
                    continue
                await apply(
                    session,
                    ProfileCreated(client_id=client_id, **profile),
                )

            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await async_engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed_demo_data())