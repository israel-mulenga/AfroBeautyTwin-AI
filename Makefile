.PHONY: up down test eval

up:
	docker compose up --build

down:
	docker compose down

test:
	cd backend && python -m pytest -q

eval:
	cd backend && python -m app.reco.evaluation --write
