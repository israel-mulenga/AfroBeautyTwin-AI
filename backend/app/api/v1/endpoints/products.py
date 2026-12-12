from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import require_salon
from app.core.database import get_db
from app.services.orders import EntityNotFoundError
from app.services.products import create_product, product_response, update_product
from app.shemas.product import ProductResponse, ProductSheetRequest

router = APIRouter()


@router.post(
    "/products", response_model=ProductResponse, status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(require_salon)],
)
async def create_product_endpoint(payload: ProductSheetRequest, db: AsyncSession = Depends(get_db)):
    """Met un article en rayon. L'identifiant (p41, p42…) est attribué par le serveur."""
    return product_response(await create_product(db, payload))


@router.put("/products/{product_id}", response_model=ProductResponse, dependencies=[Depends(require_salon)])
async def update_product_endpoint(product_id: str, payload: ProductSheetRequest, db: AsyncSession = Depends(get_db)):
    """Modifie la fiche d'un article. Sans `stock`, le stock ne change pas."""
    try:
        return product_response(await update_product(db, product_id, payload))
    except EntityNotFoundError as exc:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Produit introuvable."}) from exc
