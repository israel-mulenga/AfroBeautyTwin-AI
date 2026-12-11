.PHONY: up down logs seed demo-reset reset-db test

# Lance la base et l'API (migrations et donnees de demonstration incluses).
up:
	@test -f .env || cp .env.example .env
	docker compose up --build

down:
	docker compose down

logs:
	docker compose logs -f api

# Recharge les donnees de demonstration (sans rien supprimer).
seed:
	docker compose exec api python -m app.services.seed

# Remet la base a l'etat de depart (Aicha et Mireille, catalogue, stocks) en quelques secondes.
demo-reset:
	docker compose exec api python -m app.services.demo_reset

# Supprime aussi le volume de la base : repart de zero au prochain "make up".
reset-db:
	docker compose down -v

test:
	cd backend && python -m pytest -q
