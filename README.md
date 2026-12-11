# AfroBeautyTwin-AI

Hackathon J2I 2026 (Universite Nouveaux Horizons), Projet 01.
Boutique en ligne intelligente de soins capillaires et cutanes africains, fondee sur trois jumeaux numeriques :
**client** (profil evolutif), **produit** (ingredients, preuves, stock) et **commercial** (stocks, commandes).

> La plateforme aide a choisir des produits cosmetiques. Elle ne pose aucun diagnostic et ne propose aucun traitement.
> Les donnees sont entierement synthetiques.

## Equipe
Israel (DevOps / chef de projet) · Glan (backend) · Jiresse (IA) · Caleb (front)

## Lancer
```bash
make up          # cree .env au premier lancement, puis base + API + site
make test        # tests du moteur de recommandation (sans base de donnees)
make eval        # evaluation chiffree du top-3 contre deux baselines (docs/EVALUATION.md)
```
- **Le site : http://localhost:5173** (il joint l'API par `/api/` : une seule adresse a ouvrir).
- API et documentation : http://localhost:8000/docs
- Au demarrage, le conteneur applique les migrations et charge les donnees de demonstration (Aicha, Mireille, catalogue).
- `make demo-reset` remet la base a l'etat de depart (a lancer entre deux repetitions de la demo).
- `make reset-db` supprime aussi le volume de la base ; `make logs` suit les journaux de l'API.
- `make test` lance les tests (depuis un environnement Python avec `pip install -r backend/requirements.txt`).

`.env` n'est jamais commite. `SECRET_KEY` (32 caracteres minimum) est obligatoire : `.env.example` en fournit une de developpement.

## Architecture
```
frontend/ (React)  ->  backend/app (FastAPI)  ->  PostgreSQL
                          └─ backend/app/reco   moteur R = w1*M + w2*E + w3*U
```
- Eligibilite : exclut ruptures, produits a eviter (apres un retour) et ingredients a eviter ;
  une allergie au « parfum » couvre aussi linalool, limonene, geraniol, etc.
- Explications : 2 a 3 raisons par produit, les plus lourdes dans le score, toujours conformes au profil et a la fiche.
- Information inconnue : signalee (« non verifiee »), jamais lue comme « sans risque ».
- Retour client : une irritation exclut le produit tout de suite ; un ingredient n'est exclu qu'apres
  deux produits irritants qui le partagent (une irritation n'est pas la preuve d'une cause).
- Poids w1, w2, w3 : >= 0, normalises par le moteur (somme = 1) ; le classement est deterministe.
- Plan de travail et criteres de validation : [docs/TASKS.md](docs/TASKS.md).
- Conception des jumeaux et des evenements : [docs/DESIGN_TWINS.md](docs/DESIGN_TWINS.md).

## Outils d'IA utilises (art. 7)
| Outil | Usage |
|---|---|
| Claude (Anthropic) | Planification, squelette du depot, moteur de recommandation v1, tests |
| Gemini « Nano Banana 3 » (Google), via Figma Weave, pour le front (Caleb) | Coiffures des cinq portraits de types de cheveux (`frontend/src/assets/portraits/`, tous sauf `3b.webp`, photo de l'equipe), puis raccordees et retouchees. Detail dans `frontend/README.md`. Les autres outils d'IA utilises pour le code du front sont a ajouter par Caleb |
| Claude (Anthropic), pour le bloc IA (Jiresse) | Catalogue et profils synthetiques (`backend/data/`), exclusion des produits a eviter, 2-3 raisons par recommandation, regle de mise a jour apres un retour, module d'evaluation, tests ; relus et valides par l'equipe |

A completer par chaque membre au fil du projet. Chaque membre doit pouvoir expliquer le code qu'il presente (art. 7).

## Evaluation (tache J7)
Protocole, resultats et limites : [docs/EVALUATION.md](docs/EVALUATION.md), regenere par `make eval`.
15 profils synthetiques x 3 produits proposes, compares a deux baselines (aleatoire, populaires) limitees aux produits en stock.
Le moteur ne propose aucun produit dangereux ni indisponible (0 sur 45, contre 6 a 7 pour les baselines).
Donnees synthetiques : ces chiffres valident le comportement du moteur, pas un benefice reel pour de vraies clientes.

## Limites
Donnees entierement synthetiques ; aucun diagnostic ni traitement ; les poids de M, E, U sont des choix d'expert
non calibres sur des donnees reelles ; l'adequation « stricte » de l'evaluation recoupe en partie le terme M.

## Licences
Voir [LICENSES.md](LICENSES.md).
