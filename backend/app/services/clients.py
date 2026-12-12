from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.event import apply
from app.services.ingredients import expand_ingredient_ids
from app.shemas.client import ClientCreateRequest
from app.shemas.event.profile import ProfileCreated

DEFAULT_WEIGHTS = (0.5, 0.2, 0.3)


async def create_client_twin(db: AsyncSession, client_id: UUID, payload: ClientCreateRequest) -> None:
    """Crée la cliente et son jumeau (événement profile_created), sans valider la transaction.

    Lève ValueError si une allergie n'est pas un ingrédient connu.
    """
    allergies = expand_ingredient_ids(payload.allergies)
    w1, w2, w3 = (
        (payload.weights.w1, payload.weights.w2, payload.weights.w3) if payload.weights else DEFAULT_WEIGHTS
    )
    await apply(
        db,
        ProfileCreated(
            client_id=client_id,
            display_name=payload.display_name or "Cliente",
            hair_type=payload.hair_type,
            porosity=payload.porosity,
            sensitive_skin=payload.sensitive_skin,
            goals=payload.goals,
            budget_max=payload.budget_max,
            prefers_african_makers=payload.prefers_african_makers,
            photo_consent=payload.photo_consent,
            allergies=allergies,
            w1=w1, w2=w2, w3=w3,
        ),
    )
