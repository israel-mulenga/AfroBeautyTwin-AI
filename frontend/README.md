# Frontend AfroBeautyTwin

React, TypeScript, Tailwind CSS et Vite.

```bash
npm install
npm run dev      # http://localhost:5173, sans API : tout passe par les mocks
npm run dev:api  # la même chose, avec le vrai moteur de recommandation
npm run build
npm run lint
npm test         # règles du profil, sélection des soins et mocks
```

## Mocks et API

Les mocks (`src/mocks/`) répondent aux routes de [DESIGN_TWINS.md](../docs/DESIGN_TWINS.md) §8 que l'API ne sert pas encore : jumeaux, commandes, avis, simulation.
Ils appliquent les règles du document et gardent leur état dans le navigateur. Le pied de page signale que les commandes et les avis sont simulés.

- `src/mocks/catalog.json` est une copie de `backend/data/catalog.json` (40 produits) : à recopier si le catalogue change.
- Quand une route est livrée par le backend, l'ajouter à `SERVED` dans `src/lib/api.ts`.

En mode `dev:api`, le serveur de dev envoie `/api` vers `http://127.0.0.1:8000`. Pour viser une autre adresse : `API_PROXY=http://... npm run dev:api`.
L'API demande PostgreSQL : elle se lance avec Docker depuis la racine du dépôt (`make up`, voir le README principal).

## Organisation

| Dossier | Contenu |
|---|---|
| `src/pages/` | Accueil, « Comment ça marche », « Les trois jumeaux », questionnaire de profil (4 étapes), jumeau, soins recommandés, achats, avis |
| `src/components/` | Barre de navigation, ouverture du logo, mise en page, planche de choix, peigne de progression, portrait du jumeau |
| `src/mocks/` | Faux serveur et copie du moteur, en attendant l'API |
| `src/lib/contract.ts` | Formes échangées avec l'API |
| `src/lib/profile.ts` | Règles du profil et traduction vers le `ClientTwin` du moteur |
| `src/lib/api.ts` | Appels à l'API, trois meilleurs produits et motifs d'exclusion |
| `src/lib/profileStore.ts` | Réponses gardées sur l'appareil et identifiant du jumeau |
| `src/lib/history.ts` | Histoire du jumeau, racontée à partir de son journal d'événements |
| `src/lib/strands.ts` | Dessin des mèches, de 3A à 4C |

L'écran reprend le logo : la personne répond à gauche, son jumeau se construit à droite.

## Logo

Un peigne afro dont le manche est formé de deux visages : la personne et son jumeau numérique.
Le vide entre les deux fronts accueille une goutte, le produit de soin. Les sillons sont les tresses.

| Fichier (`src/assets/logo/`) | Usage |
|---|---|
| `logo-horizontal.svg` | En-tête, documents |
| `logo-horizontal-blanc.svg` | Sur fond foncé |
| `logo-vertical.svg` | Accueil, affiche, présentation |
| `symbole.svg`, `symbole-blanc.svg`, `symbole-noir.svg` | Symbole seul |
| `public/favicon.svg` | Version simplifiée pour les petites tailles |

Couleurs : bissap `#A3184A`, indigo `#1F2A63`, aloe `#2E9E6B`.
Nom composé en Reem Kufi (SIL OFL 1.1), vectorisé.
