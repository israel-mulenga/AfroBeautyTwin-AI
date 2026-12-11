# Evaluation du classement (tache J7)

Genere par `python -m app.reco.evaluation --write`. Ne pas modifier a la main.

## Protocole

- **Donnees** : 15 profils clients et 40 produits, tous synthetiques (`backend/data/`).
- **Mesure** : pour chaque profil, les 3 premiers produits proposes par chaque methode (45 propositions au total).
- **Baselines** : *aleatoire* (1000 tirages, graine 2026) et *populaires* (classement de ventes synthetique,
  identique pour tous). Toutes deux ne proposent que des produits **en stock** et ignorent le profil.
- **Propositions dangereuses ou indisponibles** : produit en rupture, ou contenant un allergene declare
  (alias du parfum inclus), ou un ingredient/produit a eviter. Verification reecrite dans `evaluation.py`,
  independante du moteur.
- **Adequation stricte@3** : proposition sure, avec type de cheveux et porosite listes par le produit,
  et prix dans le budget.
- **Objectif couvert@3** : le produit porte au moins un tag correspondant a un objectif declare.

## Resultats

| Methode | Propositions dangereuses ou indisponibles (sur 45) | Adequation stricte@3 | Objectif couvert@3 | Sans liste d'ingredients (signalees) |
|---|---|---|---|---|
| Moteur (poids 0.5 / 0.2 / 0.3) | 0.0 | 100% | 80% | 0.0 |
| Baseline populaires (en stock) | 7.0 | 42% | 33% | 15.0 |
| Baseline aleatoire (en stock, moyenne de 1000 tirages) | 6.3 | 50% | 42% | 5.0 |

## Sensibilite aux poids (moteur seul)

| Methode | Propositions dangereuses ou indisponibles (sur 45) | Adequation stricte@3 | Objectif couvert@3 | Sans liste d'ingredients (signalees) |
|---|---|---|---|---|
| Defaut 0.5 / 0.2 / 0.3 | 0.0 | 100% | 80% | 0.0 |
| Compatibilite seule 1 / 0 / 0 | 0.0 | 78% | 100% | 2.0 |
| Preuves seules 0 / 1 / 0 | 0.0 | 76% | 40% | 0.0 |
| Preferences seules 0 / 0 / 1 | 0.0 | 76% | 42% | 1.0 |

## Limites

- Donnees synthetiques ecrites par l'equipe : ces chiffres valident le **comportement** du moteur, pas un
  benefice reel pour de vraies clientes.
- L'« adequation stricte » recoupe en partie le terme M du score : le moteur est avantage sur cette mesure.
  La mesure de securite (premiere colonne) est la plus parlante, car elle ne depend pas du score.
- Le classement « populaires » est un tirage synthetique unique ; il represente un classement non personnalise,
  pas les ventes d'un vrai salon.
- Le moteur ne pose aucun diagnostic et ne propose aucun traitement.
