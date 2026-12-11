# Licences des composants externes (art. 7)

| Composant | Usage | Licence |
|---|---|---|
| FastAPI | API | MIT |
| Uvicorn | Serveur ASGI | BSD-3-Clause |
| Pydantic | Validation | MIT |
| SQLAlchemy | ORM | MIT |
| Alembic | Migrations | MIT |
| psycopg | Driver PostgreSQL (migrations) | LGPL-3.0 |
| asyncpg | Driver PostgreSQL asynchrone | Apache-2.0 |
| greenlet | Requis par SQLAlchemy asynchrone | MIT |
| python-dotenv | Lecture du fichier .env | BSD-3-Clause |
| pydantic-settings | Configuration | MIT |
| PostgreSQL | Base de donnees | PostgreSQL License |
| pytest | Tests | MIT |
| httpx | Client HTTP de test | BSD-3-Clause |

Donnees : catalogue et profils clients synthetiques, crees par l'equipe (aucune donnee reelle).
Ajouter ici toute bibliotheque, image, son ou jeu de donnees ajoute ensuite.

Ajouts du bloc IA : aucune nouvelle bibliotheque (le moteur, le chargement des donnees et l'evaluation
n'utilisent que la bibliotheque standard de Python).
Donnees ajoutees : `backend/data/catalog.json` (40 produits fictifs), `backend/data/clients.json` (15 profils fictifs),
`backend/data/popularity.json` (ventes fictives, tirage aleatoire graine 2026). Ecrits par l'equipe avec l'aide de Claude
(Anthropic) ; aucune donnee reelle, aucune marque, aucune image.
