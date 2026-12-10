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
cp .env.example .env
make up          # API : http://localhost:8000/docs
make test        # tests du moteur de recommandation
```

## Architecture
```
frontend/ (React)  ->  backend/app (FastAPI)  ->  PostgreSQL
                          └─ backend/app/reco   moteur R = w1*M + w2*E + w3*U
```
- Eligibilite : exclut ruptures et ingredients a eviter.
- Information inconnue : signalee (« non verifiee »), jamais lue comme « sans risque ».
- Plan de travail et criteres de validation : [docs/TASKS.md](docs/TASKS.md).
- Conception des jumeaux et des evenements : [docs/DESIGN_TWINS.md](docs/DESIGN_TWINS.md).

## Outils d'IA utilises (art. 7)
| Outil | Usage |
|---|---|
| Claude (Anthropic) | Planification, squelette du depot, moteur de recommandation v1, tests |

A completer par chaque membre au fil du projet.

## Licences
Voir [LICENSES.md](LICENSES.md).
