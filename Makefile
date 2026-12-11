.PHONY: up down logs seed demo-reset reset-db test test-api migrate eval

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

# Tests du moteur (sans base de donnees). Les tests d'API sont ignores.
test:
	cd backend && python -m pytest -q

# Tests du moteur ET de l'API, dans le conteneur. Ils ecrivent dans la base : la demo est remise a zero ensuite.
test-api:
	docker compose exec -e API_TESTS=1 api python -m pytest -q; status=$$?; docker compose exec api python -m app.services.demo_reset; exit $$status

eval:
	cd backend && python -m app.reco.evaluation --write

migrate:
	docker compose up -d --wait db
	docker compose run --rm --no-deps api python -m alembic upgrade head

seed: migrate
	docker compose run --rm --no-deps api python -m app.services.seed
