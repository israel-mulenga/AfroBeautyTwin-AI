.PHONY: up down logs seed demo-reset reset-db test migrate eval

# Lance la base et l'API (migrations et donnees de demonstration incluses).
up:
	@test -f .env || cp .env.example .env
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f api

# Remet la base a l'etat de depart (Aicha et Mireille, catalogue, stocks) en quelques secondes.
demo-reset:
	docker compose exec api python -m app.services.demo_reset

# Supprime aussi le volume de la base : repart de zero au prochain "make up".
reset-db:
	docker compose down -v

test:
	cd backend && python -m pytest -q

eval:
	cd backend && python -m app.reco.evaluation --write

migrate:
	docker compose up -d --wait db
	docker compose run --rm --no-deps api python -m alembic upgrade head

seed: migrate
	docker compose run --rm --no-deps api python -m app.services.seed
