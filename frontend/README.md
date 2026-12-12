# Frontend AfroBeautyTwin

React, TypeScript, Tailwind CSS et Vite.

```bash
npm install
npm run dev      # http://localhost:5173, avec l'API lancée
npm run build
npm run lint
npm test         # profil, fiche d'article, traduction des réponses de l'API, histoire du jumeau, ordre du stock
```

## Données

Toutes les données viennent de l'API (`backend/`) : produits, ingrédients, jumeaux, recommandations, commandes, avis et stock. Le frontend n'a ni catalogue, ni moteur, ni réponse simulée : sans l'API, les pages affichent une erreur et un bouton « Réessayer ».

Depuis la racine du dépôt : `make up` lance la base, l'API et le site construit (service `web`, http://localhost:5173), `make demo-reset` remet Aïcha, Mireille, le catalogue et les stocks à leur état de départ.

Le serveur de dev envoie `/api` vers `http://127.0.0.1:8000`. Pour viser une autre adresse : `API_PROXY=http://... npm run dev`. Pour un site construit avec `npm run build`, l'adresse de l'API se donne dans `VITE_API_URL` (`/api` par défaut).

| Écran | Routes lues ou appelées |
|---|---|
| `/comment-ca-marche` | `GET /demo/example` (public : le profil et les soins d'Aïcha) |
| `/inscription`, `/profil` | `GET /ingredients`, `POST /clients` (avec `email` et `password`), `PUT /clients/{id}/profile` |
| `/connexion` | `POST /auth/login`, `GET /twins/client/{id}` |
| `/jumeau`, `/achats` | `GET /twins/client/{id}`, `GET /events`, `GET /orders`, `GET /products`, `POST /orders/{id}/cancel` |
| `/et-si` | `GET /clients/{id}/recommendations`, `POST /simulate` |
| `/soins` | `GET /clients/{id}/recommendations`, `GET /products`, `POST /orders` |
| `/achats/{produit}` | `POST /feedback` |
| `/salon`, `/salon/articles` | `GET /twins/commercial`, `GET /orders`, `GET /products`, `POST /stock/restock` |
| `/salon/articles/nouveau`, `/salon/articles/{produit}` | `GET /ingredients`, `POST /products`, `PUT /products/{id}` |

Le salon relit ses données toutes les quatre secondes : une commande passée sur un autre appareil y apparaît en moins de cinq secondes.

**Comptes** : on retrouve son jumeau avec l'adresse e-mail et le mot de passe choisis à l'inscription. `POST /clients` les reçoit avec le profil, à la fin du questionnaire (409 si l'adresse a déjà un jumeau) ; `POST /auth/login` reçoit `{ email, password }` et renvoie `{ client_id }`, ou 401. Tant que l'API n'a pas `POST /auth/login`, la connexion affiche « pas encore ouverte ». Le mot de passe reste en mémoire jusqu'à la création du jumeau, jamais dans le navigateur ; après un rechargement, il est redemandé. Les autres routes ne demandent pas de preuve de connexion : qui connaît l'identifiant d'un jumeau peut encore le lire.

La boutique ne montre aucun lien vers le salon : le personnel l'ouvre à l'adresse `/salon`. C'est caché, pas protégé. N'utiliser que des données fictives.

Pas encore possible, faute de route dans l'API : retrouver un mot de passe oublié, effacer un jumeau, ajouter sa propre photo à un article.

La fiche d'article enregistre avec `POST /products` (l'API donne l'identifiant du nouvel article) et `PUT /products/{id}`. Le site lit d'abord `GET /openapi.json` : face à une API plus ancienne, sans ces deux routes, la fiche s'ouvre mais prévient qu'elle ne peut pas être enregistrée. Corps envoyé : `ProductSheet` dans `src/lib/contract.ts`.

## Organisation

| Dossier | Contenu |
|---|---|
| `src/pages/` | Accueil, comment ça marche, les trois jumeaux, prénom, jumeaux à retrouver, questionnaire de profil (4 étapes), jumeau, soins recommandés, simulation « et si ? », achats, avis, tableau de bord, articles et fiche d'article du salon |
| `src/components/` | Barre de navigation, ouverture du logo, mise en page, planche de choix, peigne de progression, portrait du jumeau |
| `src/lib/contract.ts` | Formes renvoyées par l'API, et celles que lisent les écrans |
| `src/lib/api.ts` | Appels à l'API et traduction de ses réponses : le seul fichier à reprendre si une route change |
| `src/lib/ingredients.ts` | Noms courants des ingrédients, d'après `GET /ingredients` |
| `src/lib/profile.ts` | Règles du questionnaire et traduction vers le profil de l'API |
| `src/lib/profileStore.ts` | Jumeau ouvert et réponses en cours, gardés par onglet |
| `src/lib/history.ts` | Histoire du jumeau, racontée à partir de son journal d'événements |
| `src/lib/article.ts` | Fiche d'un article : contrôles, et traduction vers l'API |
| `src/lib/photos.ts` | Une photo par catégorie de produit, avec son auteur |
| `src/lib/whatIf.ts` | Simulation « et si ? » : réglages envoyés à l'API et écart entre les deux classements |
| `src/lib/purchases.ts` | Achats d'une personne, commandes annulées comprises |
| `src/lib/salon.ts` | Pages du salon, stock et ventes de chaque article, ordre d'urgence |
| `src/lib/strands.ts` | Dessin des mèches, de 3A à 4C |
| `src/lib/api.captures.json` | Vraies réponses de l'API, rejouées par les tests seulement |

L'écran reprend le logo : la personne répond à gauche, son jumeau se construit à droite. Au salon, une barre latérale remplace celle du haut sur grand écran, et le tableau de bord montre le jumeau commercial : stock, alertes, ventes et commandes récentes.

## Portraits

`src/assets/portraits/` : une image par type de cheveux, de `3a.webp` à `4c.webp`. `HairPortrait` affiche celle de la mèche choisie, découpée en dents de peigne par `CombEdge`, sur l'accueil, la connexion et le panneau du jumeau. Sans mèche choisie, l'accueil et la connexion montrent la 4C, et le panneau du jumeau garde le dessin du logo. Les cases du choix des cheveux (`HairChoicePhoto`) reprennent les mêmes images, avec le dessin de la boucle en coin.

- `3b.webp` : photo fournie par l'équipe, cheveux d'origine.
- Les cinq autres : même photo, coiffure générée par IA (Gemini Nano Banana 3, via Figma Weave), puis raccordée. Sont aussi générés le haut du front, les tempes, le bord des joues, les oreilles et, sur `4a.webp`, le décor et le cou que les cheveux cachaient.
- Le reste du visage, la tenue et le décor viennent de la photo.
- Les six ont reçu la même retouche de couleur : voile gris retiré, peau ramenée à un brun chaud sans être éclaircie. Les traits ne sont pas modifiés.

## Photos de produits

`src/assets/produits/` : une photo par catégorie de produit (`src/lib/photos.ts`), affichée partout où un produit apparaît. Ce sont de vrais produits sans marque, choisis pour illustrer un catalogue fictif : la photo montre un produit du même genre, pas l'article lui-même. L'auteur s'affiche au survol : certaines licences demandent de le citer.

| Fichier | Source | Auteur | Licence | Retouche |
|---|---|---|---|---|
| `creme-karite.webp` | [Mélange du Beurre de karité et huiles essentielles](https://commons.wikimedia.org/wiki/File:M%C3%A9lange_du_Beurre_de_karit%C3%A9_et_huiles_essentielles_dans_une_boite_pour_massage_02.jpg) | Adoscam | CC BY-SA 4.0 (l'image retouchée garde cette licence) | Recadrée, éclaircie |
| `gel-tubes.webp` | [Moisturiser and Hair Conditioner](https://commons.wikimedia.org/wiki/File:Moisturiser_and_Hair_Conditioner.jpg) | geehairimages | CC BY 2.0 | Recadrée |
| `masque-pot.webp` | [Person holding an open jar of natural skincare product](https://commons.wikimedia.org/wiki/File:Person_holding_an_open_jar_of_natural_skincare_product_in_a_cozy_setting_during_daylight.jpg) | Shixart1985 | CC BY 2.0 | Recadrée |
| `creme-pot.webp` | [Facial cream](https://www.flickr.com/photos/194961536@N05/52302063517) | Relax Photos | CC BY 2.0 | Recadrée |
| `gel-vert.webp` | [hair gel](https://www.flickr.com/photos/53611153@N00/267355026) | Darwin Bell | CC BY 2.0 | Recadrée |
| `spray-salon.webp` | [Hair Salon Water Spray Bottle](https://www.flickr.com/photos/144152028@N08/32182141195) | aronbaker2 | CC BY 2.0 | Recadrée |
| `shampoing-solide.webp` | [Shampoo y crema de enjuage sólidos](https://commons.wikimedia.org/wiki/File:Shampoo_y_crema_de_enjuage_s%C3%B3lidos.jpg) | Sangianense | CC BY-SA 4.0 (l'image retouchée garde cette licence) | Recadrée |
| `beurre-bocal.webp` | [ROGANE-NARGIL](https://commons.wikimedia.org/wiki/File:ROGANE-NARGIL.jpg) | Dana Tentis | CC0 | Recadrée |
| `huiles-flacons.webp` | [rawpixel 11515788](https://www.rawpixel.com/image/11515788/bottles-beard-oil-blank-label) | non indiqué | CC0 | Recadrée |
| `serum-flacon.webp` | [rawpixel 11524368](https://www.rawpixel.com/image/11524368/back-side-beard-oil-bottle) | non indiqué | CC0 | Recadrée |
| `baume-boite.webp` | [rawpixel 11524197](https://www.rawpixel.com/image/11524197/photo-image-texture-public-domain-products) | non indiqué | CC0 | Recadrée |
| `lait-pompe.webp` | [rawpixel 5944151](https://www.rawpixel.com/image/5944151/free-public-domain-cc0-photo) | non indiqué | CC0 | Recadrée |
| `bouteilles-blanches.webp` | [rawpixel 5945833](https://www.rawpixel.com/image/5945833/free-public-domain-cc0-photo) | non indiqué | CC0 | Recadrée |
| `savons.webp` | [rawpixel 5958811](https://www.rawpixel.com/image/5958811/free-public-domain-cc0-photo) | non indiqué | CC0 | Recadrée |
| `gommage-pot.webp` | [rawpixel 5941887](https://www.rawpixel.com/image/5941887/free-public-domain-cc0-photo) | non indiqué | CC0 | Recadrée |

## Photos de porosité

`src/assets/porosite/` : trois gros plans de gouttes d'eau sur des cheveux crépus, pour la question « Comment réagissent-ils à l'eau ? » : la goutte perle (basse), entre à moitié (moyenne), est bue (haute). Aucune photo libre ne montrait les trois cas : elles sont générées par IA (Gemini 3.1 Flash Image, via Figma AI) et ne montrent aucune personne réelle. Recadrées sur les gouttes, réduites en WebP 640 × 480.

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
