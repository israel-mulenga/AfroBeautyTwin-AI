import logging
from contextlib import asynccontextmanager
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.core.database import get_db
from app.core.config import settings
from app.api.v1.router import api_router
from app.models.jumeau_client import Client
from app.models.jumeau_produit import ProductTwinRow
from app.shemas.client import DemoClientResponse
from app.shemas.product import IngredientResponse, ProductResponse
from app.services.ingredients import INGREDIENTS
from app.services.products import product_response
from app.services.seed import DEMO_CLIENTS



logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield



app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url="/openapi.json",
    description="Backend orienté événements pour la gestion des jumeaux numériques (Client, Produit, Commercial) et la recommandation cosmétique explicable.",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Configuration du Middleware CORS
if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[str(origin) for origin in settings.BACKEND_CORS_ORIGINS],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )


# Inclusion du routeur principal API V1
app.include_router(api_router)

@app.exception_handler(StarletteHTTPException)
async def handle_http_error(request, exc: StarletteHTTPException):
    detail = exc.detail
    error = detail if isinstance(detail, dict) else {}
    code = error.get("code") or {
        400: "invalid_request",
        404: "not_found",
        409: "stock_insufficient",
        422: "validation_error",
    }.get(exc.status_code, "request_error")
    message = error.get("message") or (detail if isinstance(detail, str) else "Requête impossible.")
    body = {"error": {"code": code, "message": message}}
    if error.get("details") is not None:
        body["error"]["details"] = error["details"]
    return JSONResponse(status_code=exc.status_code, content=body, headers=exc.headers)


@app.exception_handler(Exception)
async def handle_unexpected_error(request, exc: Exception):
    """Une erreur imprévue ne montre rien de ses causes (requête SQL, chemin de fichier…) : elle va au journal."""
    logger.exception("Erreur inattendue sur %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "internal_error", "message": "Une erreur inattendue est survenue. Réessayez dans un instant."}},
    )


@app.exception_handler(RequestValidationError)
async def handle_validation_error(request, exc: RequestValidationError):
    errors = exc.errors()
    malformed_json = any(error.get("type") == "json_invalid" for error in errors)
    return JSONResponse(
        status_code=400 if malformed_json else 422,
        content={
            "error": {
                "code": "invalid_request" if malformed_json else "validation_error",
                "message": "Corps JSON mal formé." if malformed_json else "La requête contient des valeurs invalides.",
                "details": jsonable_encoder(errors),
            }
        },
    )


@app.get("/health")
async def health_check(db: AsyncSession = Depends(get_db)):
    await db.execute(text("SELECT 1"))
    return {"status": "ok"}


@app.get("/products", response_model=list[ProductResponse])
async def products(db: AsyncSession = Depends(get_db)):
    statement = (
        select(ProductTwinRow)
        .options(selectinload(ProductTwinRow.supplier), selectinload(ProductTwinRow.inventory))
        .order_by(ProductTwinRow.id)
    )
    rows = (await db.scalars(statement)).all()
    return [product_response(product) for product in rows]


@app.get("/products/{product_id}", response_model=ProductResponse)
async def get_product(product_id: str, db: AsyncSession = Depends(get_db)):
    product = await db.scalar(
        select(ProductTwinRow)
        .options(selectinload(ProductTwinRow.supplier), selectinload(ProductTwinRow.inventory))
        .where(ProductTwinRow.id == product_id)
    )
    if product is None:
        raise HTTPException(status_code=404, detail={"code": "not_found", "message": "Produit introuvable."})
    return product_response(product)


@app.get("/ingredients", response_model=list[IngredientResponse])
def get_ingredients():
    return list(INGREDIENTS)


@app.get("/demo/clients", response_model=list[DemoClientResponse])
async def get_demo_clients(db: AsyncSession = Depends(get_db)):
    clients = (await db.scalars(
        select(Client)
        .options(selectinload(Client.twin))
        .where(Client.id.in_(DEMO_CLIENTS))
        .order_by(Client.display_name)
    )).all()
    return [
        {
            "client_id": str(client.id),
            "display_name": client.display_name,
            "summary": f"{client.twin.hair_type}, porosité {client.twin.porosity}",
        }
        for client in clients
        if client.twin is not None
    ]


