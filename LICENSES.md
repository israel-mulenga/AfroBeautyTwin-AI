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
| React, React DOM | Interface | MIT |
| Vite, @vitejs/plugin-react | Serveur de dev et build du front | MIT |
| TypeScript | Typage du front | Apache-2.0 |
| Oxlint | Lint du front | MIT |
| React Router | Navigation du front | MIT |
| Tailwind CSS | Styles du front | MIT |
| Vitest | Tests du front | MIT |
| Reem Kufi (Fontsource) | Police du logo et des titres | SIL OFL 1.1 |
| Andika (Fontsource) | Police des textes | SIL OFL 1.1 |
| @types/node, @types/react, @types/react-dom | Types TypeScript du front | MIT |
| Node.js (image Docker node:22-slim) | Construction et service du front dans Docker | MIT |

Donnees : catalogue et profils clients synthetiques, crees par l'equipe (aucune donnee reelle).
Ajouter ici toute bibliotheque, image, son ou jeu de donnees ajoute ensuite.

Ajouts du bloc IA : aucune nouvelle bibliotheque (le moteur, le chargement des donnees et l'evaluation
n'utilisent que la bibliotheque standard de Python).
Donnees ajoutees : `backend/data/catalog.json` (46 produits fictifs), `backend/data/clients.json` (15 profils fictifs),
`backend/data/popularity.json` (ventes fictives, tirage aleatoire graine 2026). Ecrits par l'equipe avec l'aide de Claude
(Anthropic) ; aucune donnee reelle, aucune marque, aucune image.

Ajouts du front (`frontend/`) :
- Donnees : aucune donnee propre, tout vient de l'API. `frontend/src/lib/api.captures.json` contient des reponses de l'API
  enregistrees pour les tests (donnees synthetiques de l'equipe).
- Logo et favicon (`frontend/src/assets/logo/`, `frontend/public/favicon.svg`) : dessines par l'equipe ; nom compose en
  Reem Kufi (SIL OFL 1.1), vectorise.
- Portraits (`frontend/src/assets/portraits/`) : `3b.webp` est une photo fournie par l'equipe ; `3a`, `3c`, `4a`, `4b` et `4c`
  reprennent cette photo, avec une coiffure generee par IA (Gemini Nano Banana 3, via Figma Weave).
- Photos de porosite (`frontend/src/assets/porosite/`, questionnaire) : generees par IA (Gemini 3.1 Flash Image, via
  Figma AI), aucune personne reelle ; recadrees et reduites.
- Logos de l'Universite Nouveaux Horizons (`frontend/src/assets/unh/`, pied de page) : fournis par l'equipe, propriete de
  l'universite qui accueille le hackathon J2I 2026. Couleurs d'origine ; recadres et reduits, l'embleme des dix ans sans
  le texte du dessous.
- Photos de produits (`frontend/src/assets/produits/`) : vrais produits sans marque, photos sous licence libre. Les licences
  CC BY et CC BY-SA demandent de citer l'auteur : il s'affiche aussi au survol de chaque photo sur le site.

| Fichier | Source | Auteur | Licence | Retouche |
|---|---|---|---|---|
| `creme-karite.webp` | [Mélange du Beurre de karité et huiles essentielles](https://commons.wikimedia.org/wiki/File:M%C3%A9lange_du_Beurre_de_karit%C3%A9_et_huiles_essentielles_dans_une_boite_pour_massage_02.jpg) | Adoscam | CC BY-SA 4.0 (l'image retouchee garde cette licence) | Recadree, eclaircie |
| `gel-tubes.webp` | [Moisturiser and Hair Conditioner](https://commons.wikimedia.org/wiki/File:Moisturiser_and_Hair_Conditioner.jpg) | geehairimages | CC BY 2.0 | Recadree |
| `masque-pot.webp` | [Person holding an open jar of natural skincare product](https://commons.wikimedia.org/wiki/File:Person_holding_an_open_jar_of_natural_skincare_product_in_a_cozy_setting_during_daylight.jpg) | Shixart1985 | CC BY 2.0 | Recadree |
| `creme-pot.webp` | [Facial cream](https://www.flickr.com/photos/194961536@N05/52302063517) | Relax Photos | CC BY 2.0 | Recadree |
| `gel-vert.webp` | [hair gel](https://www.flickr.com/photos/53611153@N00/267355026) | Darwin Bell | CC BY 2.0 | Recadree |
| `spray-salon.webp` | [Hair Salon Water Spray Bottle](https://www.flickr.com/photos/144152028@N08/32182141195) | aronbaker2 | CC BY 2.0 | Recadree |
| `shampoing-solide.webp` | [Shampoo y crema de enjuage sólidos](https://commons.wikimedia.org/wiki/File:Shampoo_y_crema_de_enjuage_s%C3%B3lidos.jpg) | Sangianense | CC BY-SA 4.0 (l'image retouchee garde cette licence) | Recadree |
| `beurre-bocal.webp` | [ROGANE-NARGIL](https://commons.wikimedia.org/wiki/File:ROGANE-NARGIL.jpg) | Dana Tentis | CC0 | Recadree |
| `huiles-flacons.webp` | [rawpixel 11515788](https://www.rawpixel.com/image/11515788/bottles-beard-oil-blank-label) | non indique | CC0 | Recadree |
| `serum-flacon.webp` | [rawpixel 11524368](https://www.rawpixel.com/image/11524368/back-side-beard-oil-bottle) | non indique | CC0 | Recadree |
| `baume-boite.webp` | [rawpixel 11524197](https://www.rawpixel.com/image/11524197/photo-image-texture-public-domain-products) | non indique | CC0 | Recadree |
| `lait-pompe.webp` | [rawpixel 5944151](https://www.rawpixel.com/image/5944151/free-public-domain-cc0-photo) | non indique | CC0 | Recadree |
| `bouteilles-blanches.webp` | [rawpixel 5945833](https://www.rawpixel.com/image/5945833/free-public-domain-cc0-photo) | non indique | CC0 | Recadree |
| `savons.webp` | [rawpixel 5958811](https://www.rawpixel.com/image/5958811/free-public-domain-cc0-photo) | non indique | CC0 | Recadree |
| `gommage-pot.webp` | [rawpixel 5941887](https://www.rawpixel.com/image/5941887/free-public-domain-cc0-photo) | non indique | CC0 | Recadree |
