from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import (
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)

from app.core.config import settings
from sqlalchemy.orm import DeclarativeBase

# 1. Création du moteur asynchrone SQLAlchemy
async_engine = create_async_engine(
    settings.ASYNC_DATABASE_URI,
    echo=False,
    future=True,
    pool_pre_ping=True,  # Vérifie que la connexion est toujours active avant de l'utiliser
    pool_size=20,        # Nombre de connexions maintenues ouvertes dans le pool
    max_overflow=10,     # Nombre maximal de connexions temporaires en cas de forte charge
)

# 2. Fabrique de sessions asynchrones
AsyncSessionLocal = async_sessionmaker(
    bind=async_engine,
    class_=AsyncSession,
    autocommit=False,
    autoflush=False,
    expire_on_commit=False,  # Évite les rechargements inutiles des objets après un commit
)


class Base(DeclarativeBase):
    pass


# 3. Dépendance FastAPI pour récupérer une session de BDD par requête
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    """
    Générateur de session asynchrone pour l'injection de dépendances FastAPI.
    Garantit la fermeture propre de la session à la fin de chaque requête HTTP.
    """
    async with AsyncSessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()