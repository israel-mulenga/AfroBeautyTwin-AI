#!/bin/sh
# Prepare la base puis lance la commande donnee (uvicorn par defaut).
# Les deux etapes sont idempotentes : relancer le conteneur ne duplique rien.
set -e

echo "[entrypoint] migrations"
alembic upgrade head

echo "[entrypoint] donnees de demonstration"
python -m app.services.seed

exec "$@"
