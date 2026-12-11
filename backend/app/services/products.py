"""Articles du salon : mise en rayon et modification d'une fiche (jumeau produit)."""
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.event import apply
from app.models.jumeau_produit import ProductTwinRow
from app.services.orders import EntityNotFoundError
from app.services.product_ids import next_product_id
from app.shemas.event.product import ProductUpserted
from app.shemas.event.stock import StockAdjusted
from app.shemas.product import ProductResponse, ProductSheetRequest, SupplierResponse

# Deux mises en rayon simultanées peuvent viser le même numéro : la clé primaire en refuse une, on réessaie.
ID_ATTEMPTS = 3


def product_response(product: ProductTwinRow) -> ProductResponse:
    supplier = product.supplier
    return ProductResponse(
        id=product.id,
        name=product.name,
        category=product.category,
        price=float(product.price),
        stock=product.inventory.quantity if product.inventory else 0,
        hair_types=product.hair_types,
        porosities=product.porosities,
        tags=product.tags,
        ingredients=product.ingredients,
        evidence=product.evidence,
        african_maker=product.african_maker,
        warnings=product.warnings,
        supplier=(
            SupplierResponse(
                name=supplier.name,
                country=supplier.country,
                is_african=supplier.is_african,
                lead_time_days=supplier.lead_time_days,
            )
            if supplier
            else None
        ),
    )


async def load_product(session: AsyncSession, product_id: str) -> ProductTwinRow | None:
    """La fiche avec son fournisseur et son stock, relus en base (pas ceux gardés en mémoire)."""
    return await session.scalar(
        select(ProductTwinRow)
        .options(selectinload(ProductTwinRow.supplier), selectinload(ProductTwinRow.inventory))
        .where(ProductTwinRow.id == product_id)
        .execution_options(populate_existing=True)
    )


def _fields(sheet: ProductSheetRequest) -> dict:
    return {
        "name": sheet.name,
        "category": sheet.category,
        "price": sheet.price,
        "hair_types": sheet.hair_types,
        "porosities": sheet.porosities,
        "tags": sheet.tags,
        "ingredients": sheet.ingredients,
        "evidence": sheet.evidence,
        "african_maker": sheet.african_maker,
        "warnings": sheet.warnings,
    }


async def create_product(session: AsyncSession, sheet: ProductSheetRequest) -> ProductTwinRow:
    """Met un nouvel article en rayon : événement product_upserted, fiche et stock de départ."""
    for attempt in range(ID_ATTEMPTS):
        product_id = next_product_id((await session.scalars(select(ProductTwinRow.id))).all())
        try:
            await apply(session, ProductUpserted(product_id=product_id, initial_stock=sheet.stock or 0, **_fields(sheet)))
            await session.commit()
            break
        except IntegrityError:
            await session.rollback()
            if attempt == ID_ATTEMPTS - 1:
                raise
        except Exception:
            await session.rollback()
            raise
    return await load_product(session, product_id)


async def update_product(session: AsyncSession, product_id: str, sheet: ProductSheetRequest) -> ProductTwinRow:
    """Modifie la fiche. Le stock ne change que s'il est donné et qu'il diffère du stock actuel."""
    product = await load_product(session, product_id)
    if product is None:
        raise EntityNotFoundError(f"Produit introuvable : {product_id}")
    current = product.inventory.quantity if product.inventory else None
    try:
        # Le fournisseur n'est pas dans la fiche : on garde celui de l'article
        await apply(session, ProductUpserted(product_id=product_id, supplier_id=product.supplier_id, **_fields(sheet)))
        if sheet.stock is not None and current is not None and sheet.stock != current:
            await apply(session, StockAdjusted(product_id=product_id, new_quantity=sheet.stock, reason="fiche article"))
        await session.commit()
    except Exception:
        await session.rollback()
        raise
    return await load_product(session, product_id)
