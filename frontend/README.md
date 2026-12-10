# Frontend AfroBeautyTwin

React, TypeScript, Tailwind CSS et Vite.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
npm run lint
npm test         # règles du profil
```

## Organisation

| Dossier | Contenu |
|---|---|
| `src/pages/` | Accueil, questionnaire de profil (4 étapes), page du jumeau |
| `src/components/` | Mise en page, planche de choix, peigne de progression, portrait du jumeau |
| `src/lib/profile.ts` | Règles du profil et traduction vers le `ClientTwin` du moteur |
| `src/lib/profileStore.ts` | Profil gardé sur l'appareil, en attendant `POST /clients` (tâche G4) |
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
