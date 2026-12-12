from fastapi import APIRouter
from app.api.v1.endpoints import (
    auth, commercial, clients, events, orders,
    products, reco
)

api_router = APIRouter()

api_router.include_router(
    auth.router,
    tags=["Authentification"]
)


api_router.include_router(
    clients.router,
    tags=["Jumeau Client & Retours"]
)

api_router.include_router(
    commercial.router,
    tags=["Jumeau Commercial"]
)

api_router.include_router(
    orders.router,
    prefix="/orders",
    tags=["Commandes"]
)

api_router.include_router(
    reco.router,
    tags=["Recommandation & Simulation"]
)

api_router.include_router(
    products.router,
    tags=["Produits"]
)

api_router.include_router(
    events.router,
    tags=["Journal d'événements"]
)

