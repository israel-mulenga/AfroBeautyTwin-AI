# Frontend AfroBeautyTwin

React, TypeScript, Tailwind CSS et Vite.

```bash
npm install
npm run dev      # http://localhost:5173, avec l'API lancée
npm run build
npm run lint
npm test         # profil, traduction des réponses de l'API, histoire du jumeau, ordre du stock
```

## Données

Toutes les données viennent de l'API (`backend/`) : produits, ingrédients, jumeaux, recommandations, commandes, avis et stock. Le frontend n'a ni catalogue, ni moteur, ni réponse simulée : sans l'API, les pages affichent une erreur et un bouton « Réessayer ».

Depuis la racine du dépôt : `make up` lance la base et l'API, `make demo-reset` remet Aïcha, Mireille, le catalogue et les stocks à leur état de départ.

Le serveur de dev envoie `/api` vers `http://127.0.0.1:8000`. Pour viser une autre adresse : `API_PROXY=http://... npm run dev`. Pour un site construit avec `npm run build`, l'adresse de l'API se donne dans `VITE_API_URL` (`/api` par défaut).

| Écran | Routes lues ou appelées |
|---|---|
| `/comment-ca-marche` | `GET /demo/clients`, puis les recommandations d'Aïcha |
| `/inscription`, `/profil` | `GET /ingredients`, `POST /clients`, `PUT /clients/{id}/profile` |
| `/connexion` | `GET /demo/clients`, `GET /twins/client/{id}` |
| `/jumeau`, `/achats` | `GET /twins/client/{id}`, `GET /events`, `GET /products` |
| `/soins` | `GET /clients/{id}/recommendations`, `GET /products`, `POST /orders` |
| `/achats/{produit}` | `POST /feedback` |
| `/salon`, `/salon/articles` | `GET /twins/commercial`, `GET /orders`, `GET /products`, `POST /stock/restock` |

Le salon relit ses données toutes les quatre secondes : une commande passée sur un autre appareil y apparaît en moins de cinq secondes.

**L'API n'a pas de comptes** : toute personne qui ouvre le site peut ouvrir un jumeau ou le salon. Le navigateur garde seulement l'identifiant des jumeaux déjà ouverts, pour les proposer dans « Retrouver mon jumeau ». N'utiliser que des données fictives.

Pas encore possible, faute de route dans l'API : se connecter avec un code, effacer un jumeau, ajouter ou modifier un article.

## Organisation

| Dossier | Contenu |
|---|---|
| `src/pages/` | Accueil, comment ça marche, les trois jumeaux, prénom, jumeaux à retrouver, questionnaire de profil (4 étapes), jumeau, soins recommandés, achats, avis, tableau de bord et articles du salon |
| `src/components/` | Barre de navigation, ouverture du logo, mise en page, planche de choix, peigne de progression, portrait du jumeau |
| `src/lib/contract.ts` | Formes renvoyées par l'API, et celles que lisent les écrans |
| `src/lib/api.ts` | Appels à l'API et traduction de ses réponses : le seul fichier à reprendre si une route change |
| `src/lib/ingredients.ts` | Noms courants des ingrédients, d'après `GET /ingredients` |
| `src/lib/profile.ts` | Règles du questionnaire et traduction vers le profil de l'API |
| `src/lib/profileStore.ts` | Jumeau ouvert et réponses en cours, gardés par onglet |
| `src/lib/history.ts` | Histoire du jumeau, racontée à partir de son journal d'événements |
| `src/lib/salon.ts` | Pages du salon, stock et ventes de chaque article, ordre d'urgence |
| `src/lib/strands.ts` | Dessin des mèches, de 3A à 4C |
| `src/lib/api.captures.json` | Vraies réponses de l'API, rejouées par les tests seulement |

L'écran reprend le logo : la personne répond à gauche, son jumeau se construit à droite. Au salon, une barre latérale remplace celle du haut sur grand écran, et le tableau de bord montre le jumeau commercial : stock, alertes, ventes et commandes récentes.

## Portraits

`src/assets/portraits/` : une image par type de cheveux, de `3a.webp` à `4c.webp`. `HairPortrait` affiche celle de la mèche choisie, découpée en dents de peigne par `CombEdge`, sur l'accueil, la connexion et le panneau du jumeau. Sans mèche choisie, l'accueil et la connexion montrent la 4C, et le panneau du jumeau garde le dessin du logo.

- `3b.webp` : photo fournie par l'équipe, cheveux d'origine.
- Les cinq autres : même photo, coiffure générée par IA (Gemini Nano Banana 3, via Figma Weave), puis raccordée. Sont aussi générés le haut du front, les tempes, le bord des joues, les oreilles et, sur `4a.webp`, le décor et le cou que les cheveux cachaient.
- Le reste du visage, la tenue et le décor viennent de la photo.
- Les six ont reçu la même retouche de couleur : voile gris retiré, peau ramenée à un brun chaud sans être éclaircie. Les traits ne sont pas modifiés.

## Photos de produits

`src/assets/produits/` : les trois photos de « Comment ça marche ». Ce sont de vrais produits sans marque, choisis pour illustrer un catalogue fictif. L'auteur s'affiche au survol de chaque photo : leurs licences demandent de le citer.

| Fichier | Source (Wikimedia Commons) | Auteur | Licence | Retouche |
|---|---|---|---|---|
| `creme-karite.webp` | [Mélange du Beurre de karité et huiles essentielles](https://commons.wikimedia.org/wiki/File:M%C3%A9lange_du_Beurre_de_karit%C3%A9_et_huiles_essentielles_dans_une_boite_pour_massage_02.jpg) | Adoscam | CC BY-SA 4.0 (l'image retouchée garde cette licence) | Recadrée, éclaircie |
| `gel-tubes.webp` | [Moisturiser and Hair Conditioner](https://commons.wikimedia.org/wiki/File:Moisturiser_and_Hair_Conditioner.jpg) | geehairimages | CC BY 2.0 | Recadrée |
| `masque-pot.webp` | [Person holding an open jar of natural skincare product](https://commons.wikimedia.org/wiki/File:Person_holding_an_open_jar_of_natural_skincare_product_in_a_cozy_setting_during_daylight.jpg) | Shixart1985 | CC BY 2.0 | Recadrée |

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
