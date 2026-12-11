# Frontend AfroBeautyTwin

React, TypeScript, Tailwind CSS et Vite.

```bash
npm install
npm run dev      # http://localhost:5173, sans API : tout passe par les mocks
npm run dev:api  # la même chose, avec le vrai moteur de recommandation
npm run build
npm run lint
npm test         # règles du profil, des articles et du stock, sélection des soins et mocks
```

## Mocks et API

Les mocks (`src/mocks/`) répondent aux routes de [DESIGN_TWINS.md](../docs/DESIGN_TWINS.md) §8 que l'API ne sert pas encore : jumeaux, commandes, avis, simulation.
Ils appliquent les règles du document et gardent leur état dans le navigateur. Le pied de page signale que les comptes, les commandes et les avis sont simulés.

- `src/mocks/catalog.json` est une copie de `backend/data/catalog.json` (40 produits) : à recopier si le catalogue change.
- Quand une route est livrée par le backend, l'ajouter à `SERVED` dans `src/lib/api.ts`.

En mode `dev:api`, le serveur de dev envoie `/api` vers `http://127.0.0.1:8000`. Pour viser une autre adresse : `API_PROXY=http://... npm run dev:api`.
L'API demande PostgreSQL : elle se lance avec Docker depuis la racine du dépôt (`make up`, voir le README principal).

## Connexion et espaces

Les pages de présentation sont publiques. Tout le reste demande de se connecter :

| Espace | Adresse | Accès |
|---|---|---|
| Personne | `/inscription`, `/connexion`, puis `/profil`, `/jumeau`, `/soins`, `/achats` | Prénom et code à quatre chiffres, choisi à l'inscription |
| Salon | `/salon/connexion`, puis `/salon`, `/salon/articles` | Code de démonstration `2026` |

La session est propre à l'onglet : on peut ouvrir le salon dans un onglet et une personne dans un autre. Le stock du salon baisse en direct à chaque commande.
« Remettre la démonstration à zéro », en bas du tableau de bord, efface les comptes, les commandes et les articles ajoutés.

**Cette connexion est simulée et ne protège rien** : les comptes sont dans le navigateur. Elle deviendra réelle quand l'API vérifiera le code (haché) et la session à chaque requête.

Routes attendues du backend, en plus de celles de DESIGN_TWINS.md §8 (formes exactes dans `src/lib/contract.ts`) :

| Route | Corps | Réponse |
|---|---|---|
| `POST /auth/register` | `{name, code}` | `{role: "client", account_id, name, client_id: null}`, 409 si le prénom est pris |
| `POST /auth/login` | `{role: "client", name, code}` ou `{role: "salon", code}` | La session, 401 si le code est faux |
| `POST /clients` | Le profil, avec `display_name` et `account_id` en plus | Le jumeau client |
| `DELETE /clients/{id}` | | `null` ; les commandes restent au salon |
| `POST /products`, `PUT /products/{id}` | La fiche de l'article et `stock` | Le produit enregistré |
| `POST /stock/restock` | `{product_id, qty}` | Le produit avec son nouveau stock |
| `GET /twins/commercial` | | Comme l'API actuelle, avec `client_name` et `items` en plus sur chaque commande récente |

Un article placé par le salon n'est connu que des mocks : avec `dev:api`, le vrai moteur ne le propose pas encore.

## Organisation

| Dossier | Contenu |
|---|---|
| `src/pages/` | Accueil, « Comment ça marche », « Les trois jumeaux », connexion, questionnaire de profil (4 étapes), jumeau, soins recommandés, achats, avis, tableau de bord et articles du salon |
| `src/components/` | Barre de navigation, ouverture du logo, mise en page, planche de choix, peigne de progression, portrait du jumeau |
| `src/mocks/` | Faux serveur et copie du moteur, en attendant l'API |
| `src/lib/contract.ts` | Formes échangées avec l'API |
| `src/lib/profile.ts` | Règles du profil et traduction vers le `ClientTwin` du moteur |
| `src/lib/api.ts` | Appels à l'API, trois meilleurs produits et motifs d'exclusion |
| `src/lib/article.ts` | Fiche d'un article : contrôles, et mises en garde déduites de la liste d'ingrédients |
| `src/lib/salon.ts` | Pages du salon, stock et ventes de chaque article, ordre d'urgence |
| `src/lib/profileStore.ts` | Personne connectée et réponses en cours, gardées par onglet |
| `src/lib/history.ts` | Histoire du jumeau, racontée à partir de son journal d'événements |
| `src/lib/strands.ts` | Dessin des mèches, de 3A à 4C |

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
