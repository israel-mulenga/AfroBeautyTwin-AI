"""Remet la base a l'etat de depart de la demonstration.

Vide toutes les tables (sauf alembic_version) puis recharge le catalogue et les clientes
de demonstration (Aicha, Mireille). A lancer entre deux repetitions : make demo-reset.
"""
import asyncio

from sqlalchemy import text

from app.core.database import Base, async_engine
from app.services.seed import seed_demo_data  # importe aussi tous les modeles


async def reset_demo_data() -> None:
    tables = ", ".join(f'"{table.name}"' for table in Base.metadata.sorted_tables)
    async with async_engine.begin() as connection:
        await connection.execute(text(f"TRUNCATE TABLE {tables} RESTART IDENTITY CASCADE"))
    # seed_demo_data ferme le moteur a la fin : il doit donc passer en dernier
    await seed_demo_data()


if __name__ == "__main__":
    asyncio.run(reset_demo_data())
    print("Base remise a l'etat de depart.")
