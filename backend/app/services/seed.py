import asyncio
import json
from pathlib import Path
from uuid import UUID

from sqlalchemy import select

from app.core.config import settings
from app.core.database import AsyncSessionLocal, async_engine
from app.core.security import hash_password
from app.event import apply
# Enregistre tous les modeles : sans cela, ce script lance seul ne trouve pas Feedback, Order...
from app.models import (  # noqa: F401
    account,
    client_exclusion_row,
    client_twin_row,
    client_twin_version,
    feedback,
    jumeau_client,
    jumeau_commercial,
    jumeau_produit,
    twin_event,
)
from app.models.account import Account
from app.models.jumeau_client import Client
from app.models.jumeau_produit import ProductTwinRow, Supplier
from app.services.suppliers import SUPPLIERS, supplier_for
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


# Email des comptes de demonstration ; leur mot de passe est DEMO_PASSWORD (valeur de test, .env.example)
DEMO_EMAILS = {
    UUID("00000000-0000-4000-8000-000000000001"): "aicha@example.com",
    UUID("00000000-0000-4000-8000-000000000002"): "mireille@example.com",
}


async def seed_demo_data() -> None:
    catalog_path = Path(__file__).resolve().parents[2] / "data" / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))

    async with AsyncSessionLocal() as session:
        try:
            # Les fournisseurs d'abord : les produits y font référence
            for supplier_id, name, country, is_african, lead_time_days in SUPPLIERS:
                if await session.get(Supplier, supplier_id) is None:
                    session.add(Supplier(
                        id=supplier_id, name=name, country=country, is_african=is_african,
                        lead_time_days=lead_time_days,
                    ))
            await session.flush()

            for product in catalog:
                existing = await session.get(ProductTwinRow, product["id"])
                if existing:
                    if existing.supplier_id is None:    # base créée avant l'ajout des fournisseurs
                        existing.supplier_id = supplier_for(product["id"], product["african_maker"])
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
                        supplier_id=supplier_for(product["id"], product["african_maker"]),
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
            await session.flush()

            # Comptes de connexion des clientes de demonstration (seulement si DEMO_PASSWORD est defini)
            if settings.DEMO_PASSWORD:
                for client_id, email in DEMO_EMAILS.items():
                    if await session.scalar(select(Account.id).where(Account.client_id == client_id)) is None:
                        session.add(Account(
                            email=email, password_hash=hash_password(settings.DEMO_PASSWORD), client_id=client_id,
                        ))

            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await async_engine.dispose()


if __name__ == "__main__":
    asyncio.run(seed_demo_data())