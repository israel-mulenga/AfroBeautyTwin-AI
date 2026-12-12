# Conception des jumeaux numériques et des modèles

Document de référence pour les tâches **G1, G2, G4, G5, G7** (Glan) et **J6** (Jiresse).
Statut : **validé par toute l'équipe** (Israel, Glan, Jiresse, Caleb) le 10 décembre 2026. Les points du §10 restent à trancher avant de coder les tables ; toute modification du schéma ou des événements passe désormais par une PR qui met ce document à jour.

## 1. Principes

1. **Un jumeau = un état + le journal des événements qui l'ont produit.** L'état courant est stocké pour des lectures rapides ; le journal (`twin_events`) explique comment on y est arrivé.
2. **Seuls les événements modifient un jumeau.** Aucun endpoint n'écrit directement dans l'état : il enregistre un événement, qui met à jour l'état.
3. **Une écriture = une transaction.** L'événement, la mise à jour de l'état et les effets sur les autres jumeaux réussissent ou échouent ensemble.
4. **La simulation travaille sur une copie en mémoire.** Elle ne touche jamais la base.
5. **Inconnu ≠ sans risque.** Les champs inconnus restent `NULL` (ingrédients, preuves) et ne sont jamais remplacés par une valeur « rassurante ».
6. **Données fictives uniquement.**

## 1 bis. Fonctionnement de l'application

### Le parcours, de bout en bout

```
 1. Profil        La cliente remplit le questionnaire          -> événement profile_created
 2. Recommandation Le moteur classe les produits éligibles     -> lecture seule
 3. Commande      Elle commande un produit                     -> order_placed (stock) + purchase_recorded (client)
 4. Retour        Elle note le produit, signale une irritation -> feedback_submitted
 5. Mise à jour   Les règles modifient son jumeau              -> exclusions, nouvelle version du profil
 6. Nouvelle reco Le classement tient compte de son retour     -> boucle bouclée
```

Les étapes 2 à 6 se répètent. **La boucle de rétroaction est le cœur du projet** : un événement du monde réel (commande, retour) change l'état des jumeaux, et ce changement modifie la recommandation suivante.

### Le moteur de recommandation, étape par étape

Appelé par `GET /clients/{id}/recommendations`. Il ne fait **que lire** : il n'écrit rien en base. Code : `backend/app/reco/engine.py`.

```
 ENTRÉES                          TRAITEMENT                                SORTIE
 ───────                          ──────────                                ──────
 jumeau client ──┐
 exclusions     ─┤   1. Charger l'état (client, produits, stock)
 produits       ─┼─> 2. Éligibilité : écarter ruptures, allergènes,   ──>  3 produits classés,
 stock          ─┤      ingrédients et produits à éviter                     chacun avec :
 poids w1,w2,w3 ─┘   3. Noter chaque produit éligible :                    - score R
                         R = w1·M + w2·E + w3·U                              - raisons lisibles
                      4. Trier par score décroissant, garder k            - avertissements
                      5. Générer raisons et avertissements
```

**Étape 2, éligibilité (règles dures).** Un produit est écarté, quel que soit son score, si :
- son stock est à 0 (`inventory.quantity`) ;
- il contient un ingrédient listé dans les exclusions de la cliente (allergie déclarée ou ingrédient appris) ;
- il figure lui-même dans ses exclusions (`avoid_product`). *À ajouter au moteur : il ne gère aujourd'hui que les ingrédients.*

Si la liste d'ingrédients d'un produit est **inconnue** (`NULL`), le produit n'est pas écarté, mais il est **signalé** (« liste d'ingrédients non vérifiée ») et ne reçoit aucun bonus de sécurité.

**Étape 3, score.** R = w1·M + w2·E + w3·U, avec M (compatibilité du profil), E (niveau de preuve) et U (budget, fabricant africain). Les poids par défaut sont 0.5 / 0.2 / 0.3 et peuvent être passés en paramètre. Chaque sous-score est entre 0 et 1 :

| Score | Calcul (valeurs actuelles du code) |
|---|---|
| **M** compatibilité | 0.35 si le type de cheveux convient · 0.25 si la porosité convient · 0.30 × (part des objectifs couverts par les tags du produit) · 0.10 si peau sensible et produit « sans-parfum » (ou 0.10 d'office sans peau sensible). **Divisé par 2** si les ingrédients sont inconnus alors que la cliente a des exclusions |
| **E** preuves | niveau de preuve ÷ 3 (inconnu → 0) |
| **U** préférences | de 0.6 à 0.45 si le prix est dans le budget (0.6 pour un produit gratuit, 0.45 s'il coûte tout le budget : à égalité par ailleurs, le moins cher par rapport au budget passe devant) · 0.4 si fabricant africain et que la cliente le souhaite (ou 0.4 d'office sans cette préférence) |

Ces sous-poids sont des **choix d'expert** faits à la main, à relire et à calibrer (tâche J7) ; le calcul exact est dans `reco/engine.py`.

**Étape 5, explications.** Chaque terme du score ajoute une raison lisible (« adapté aux cheveux 4B », « sans parfum », « preuve 2/3 », « fabricant africain »). L'explication est donc **fabriquée à partir du calcul**, elle ne peut pas contredire le score. Chaque raison porte sa contribution au score (points × poids du terme) ; on **affiche les 3 qui pèsent le plus**, par ordre décroissant. Un test vérifie que chaque raison affichée est vraie au regard du profil et de la fiche produit.

**Ce que le moteur ne fait jamais :** poser un diagnostic, proposer un traitement, ou considérer une information absente comme une preuve d'innocuité.

### La boucle de rétroaction

```
  Recommandation ─> Commande ─> Retour de la cliente
        ▲                            │
        │                            ▼
        │                   événement feedback_submitted
        │                            │
        │            ┌───────────────┴───────────────┐
        │            ▼                               ▼
        │     table feedback                  règles de mise à jour (§5)
        │     (note, irritation)               │
        │                                      ▼
        │                       client_exclusions (+ source_event_id)
        │                       client_twin (nouvelle version)
        └───────────── le moteur lit l'état mis à jour ◄──┘
```

**Règles de la première version** (détail au §5 ; code : `reco/feedback.py`, tâche J6) :
1. `irritation = true` → le **produit** est exclu tout de suite pour cette cliente.
2. Un **ingrédient** n'est enregistré comme « à éviter » qu'à partir de **deux produits distincts** qui l'ont irritée (`min_reports = 2`), et seulement s'il ne figure dans **aucun** produit qu'elle a noté 4 ou 5. Un seul retour ne désigne donc jamais un ingrédient : une irritation n'est pas la preuve qu'un ingrédient en est la cause.
3. Une mauvaise note sans irritation est enregistrée mais ne crée pas d'exclusion.
4. Produit sans liste d'ingrédients : le signal reste « non attribué », seul le produit est exclu.
5. Garde-fou : l'eau (`aqua`) et tout ingrédient présent dans plus de 35 % du catalogue sont trop répandus pour être désignés (sinon deux retours exclueraient la moitié des produits).
6. Chaque exclusion garde l'événement qui l'a créée : on peut toujours répondre à « pourquoi ce produit a disparu ? ».

**Exemple : Aïcha** (cheveux 4B, porosité haute, peau sensible, allergie au parfum, budget 20 $, préfère les fabricants africains), sur le catalogue d'exemple à 5 produits.

| | Avant le retour | Après le retour |
|---|---|---|
| Événement | | `feedback_submitted` : crème karité (p01), note 1, irritation |
| Exclusions | `parfum` (allergie) | + produit `p01` (aucun ingrédient : un seul retour) |
| 1er | Lait corps mangue (p05), **0.91** | Lait corps mangue (p05), **0.91** |
| 2e | Crème karité (p01), 0.91 | Masque protéine (p04), **0.29** (ingrédients non vérifiés) |
| Explication affichée | « dans votre budget, adapté aux cheveux 4B, répond à vos objectifs : hydratation » (p01, 2e) | « la crème karité n'est plus proposée suite à votre retour » |

Avec seulement 5 produits dans le catalogue d'exemple, il reste moins de 3 recommandations. Sur le catalogue de 40 produits (`data/catalog.json`, avant l'ajout des produits 3A/3B), le top 3 d'Aïcha passe de p01, p05, p09 à p05, p09, p10 (avec des scores très proches, départagés par le prix par rapport au budget).

**Décision J6 (point 6 du §10)** : exclure d'office un ingrédient à partir d'un seul retour pouvait éliminer trop de produits. On retient l'option prudente : produit exclu tout de suite, ingrédient seulement après deux retours qui le partagent. Le seuil est un paramètre (`min_reports=1` redonne la version « un retour suffit » décrite dans l'exemple E).

### La simulation (« et si ? »)

`POST /simulate` fait la même chose que le moteur, mais **sur une copie de l'état**, modifiée à la demande : produit mis en rupture, poids changés, budget différent. Il renvoie les classements avant et après, sans rien écrire en base. C'est ce qui permet de **comparer des interventions** devant le jury (§6).

### Exemples concrets

Les exemples A à D utilisent le catalogue d'exemple (5 produits) et **les scores du moteur actuel** (calculés avec `reco/engine.py`, poids 0.5 / 0.2 / 0.3 sauf indication). Les exemples E et F montrent le comportement visé pour la boucle de rétroaction, qui n'est pas encore codée.

Les clientes de ces exemples :

| | Aïcha | Mireille |
|---|---|---|
| Cheveux / porosité | 4B / haute | 3C / moyenne |
| Peau sensible | oui | non |
| Allergies | parfum | aucune |
| Objectif | hydratation | définition |
| Budget | 20 $ | 10 $ |
| Fabricants africains | souhaités | pas de préférence |

Les produits : **p01** crème karité (12 $, preuve 2/3, sans parfum, africain) · **p02** gel définition (9,5 $, preuve 1/3, contient du parfum) · **p03** huile de ricin (stock 0) · **p04** masque protéine (18 $, ingrédients et preuve inconnus) · **p05** lait corps mangue (11 $, preuve 2/3, sans parfum, africain).

#### A. Le moteur pour Aïcha, produit par produit

| Produit | Éligible ? | M | E | U | R = 0.5·M + 0.2·E + 0.3·U |
|---|---|---|---|---|---|
| p05 lait mangue (11 $) | oui | 1.00 | 0.67 | 0.92 | 0.5 + 0.133 + 0.275 = **0.91** |
| p01 crème karité (12 $) | oui | 1.00 | 0.67 | 0.91 | 0.5 + 0.133 + 0.273 = **0.91** (0.9063 contre 0.9086 : le moins cher passe devant) |
| p04 masque protéine (18 $) | oui, avec avertissements | 0.30 | 0 | 0.47 | 0.15 + 0 + 0.14 = **0.29** |
| p02 gel définition | **non** : contient du parfum (allergie) | | | | |
| p03 huile de ricin | **non** : rupture de stock | | | | |

Pourquoi M = 0.30 pour p04 : cheveux ✔ (0.35) + porosité ✔ (0.25) + objectif non couvert (0) + pas « sans parfum » (0) = 0.60, puis **divisé par 2** car ses ingrédients sont inconnus alors qu'Aïcha a une allergie.

Réponse de l'API pour le premier produit :

```json
{
  "product_id": "p01",
  "name": "Creme hydratante karite",
  "score": 0.9063,
  "m": 1.0, "e": 0.667, "u": 0.91,
  "reasons": ["dans votre budget", "adapte aux cheveux 4B",
              "repond a vos objectifs : hydratation"],
  "warnings": []
}
```

Pour p04, `warnings` vaut `["liste d'ingredients non verifiee", "composition non verifiee alors que vous evitez : parfum", "niveau de preuve inconnu"]`.

#### B. Même catalogue, autre cliente : la personnalisation

Pour Mireille, le classement est **différent** :

| Produit | M | E | U | R |
|---|---|---|---|---|
| p02 gel définition | 1.00 | 0.33 | 1.00 | **0.87** |
| p05 lait mangue | 0.70 | 0.67 | 0.40 | **0.60** |
| p01 crème karité | 0.35 | 0.67 | 0.40 | **0.43** |
| p04 masque protéine | 0.10 | 0 | 0.40 | **0.17** |

Le gel de définition, **exclu pour Aïcha** (parfum), arrive **premier** pour Mireille : elle n'a pas d'allergie, ses cheveux sont 3C et son objectif est la définition. La crème karité, première pour Aïcha, tombe à la 3e place : elle n'est pas conçue pour les cheveux 3C.

#### C. Effet des poids (Mireille)

Avec les poids par défaut (0.5 / 0.2 / 0.3), p02 est devant. Si l'on donne plus d'importance aux preuves : **w = (0.2, 0.6, 0.2)**.

| Produit | Calcul | R | Rang |
|---|---|---|---|
| p05 lait mangue | 0.2×0.70 + 0.6×0.67 + 0.2×0.40 | **0.62** | 1er (était 2e) |
| p02 gel définition | 0.2×1.00 + 0.6×0.33 + 0.2×1.00 | **0.60** | 2e (était 1er) |
| p01 crème karité | 0.2×0.35 + 0.6×0.67 + 0.2×0.40 | **0.55** | 3e |

Le gel, moins prouvé (1/3), cède sa place au lait de mangue. C'est ce que l'on montrera avec les curseurs de la simulation.

#### D. Simulation : « et si la crème karité tombe en rupture ? » (Aïcha)

Requête : `POST /simulate` avec `{"client_id": "aicha", "set_stock": {"p01": 0}}`. Réponse attendue :

```json
{
  "before":  [{"product_id": "p05", "score": 0.91}, {"product_id": "p01", "score": 0.91}, {"product_id": "p04", "score": 0.29}],
  "after":   [{"product_id": "p05", "score": 0.91}, {"product_id": "p04", "score": 0.29}],
  "changes": ["p01 exclu : rupture de stock"]
}
```

Le stock réel de p01 reste inchangé en base : seule la copie en mémoire a été modifiée.

#### E. La boucle de rétroaction, événement par événement (Aïcha)

Aïcha commande la crème karité (p01), puis écrit qu'elle l'a irritée, après avoir noté 5 le lait de mangue (p05). *Cet exemple montre le cas `min_reports = 1` pour détailler toutes les écritures possibles ; avec la règle retenue (`min_reports = 2`), seule la ligne `avoid_product` de `client_exclusions` est créée.*

**1. Commande** : `POST /orders` écrit, dans la même transaction :

| Table | Écriture |
|---|---|
| `inventory` | p01 : `quantity` 14 → 13 |
| `orders`, `order_items` | commande de 1 × p01 à 12 $ |
| `twin_events` | `{"twin":"commercial","type":"order_placed","payload":{"order_id":"o1","client_id":"aicha","items":[{"product_id":"p01","qty":1}]}}` |
| `twin_events` | `{"twin":"client","entity_id":"aicha","type":"purchase_recorded","payload":{"order_id":"o1","product_ids":["p01"]}}` |

**2. Retour** : `POST /feedback` avec `{"client_id":"aicha","product_id":"p01","rating":1,"irritation":true}`.

| Table | Écriture |
|---|---|
| `feedback` | une ligne : p01, note 1, `irritation = true` |
| `twin_events` | `{"twin":"client","entity_id":"aicha","type":"feedback_submitted","payload":{"product_id":"p01","rating":1,"irritation":true}}` |
| `client_exclusions` | `avoid_product` = `p01` · `avoid_ingredient` = `butyrospermum parkii` · `avoid_ingredient` = `glycerin`, chacune avec `source_event_id` pointant vers l'événement ci-dessus |
| `client_twin` | `version` 1 → 2 |
| `client_twin_versions` | une copie de l'état v2 liée à l'événement |

Les deux ingrédients suspects sont ceux de p01 qui ne figurent pas dans p05, noté 5 : l'`aqua`, commun aux deux, est écartée.

**3. Nouvelle recommandation** (Aïcha, après retour) :

| Produit | R | Statut |
|---|---|---|
| p05 lait mangue | **0.91** | 1er |
| p04 masque protéine | **0.29** | 2e, avertissements conservés |
| p01 crème karité | | **exclu** : produit à éviter (retour du jour) |

L'explication affichée à Aïcha pour la disparition de p01 est lue dans `client_exclusions.source_event_id`, puis dans `twin_events` : *« Cette crème n'est plus proposée suite à votre retour. »*

#### F. Retour sans irritation : pas d'exclusion

Si Mireille note le gel p02 **2/5 sans irritation**, `feedback` et `twin_events` sont écrits, mais **aucune exclusion** n'est créée : une note moyenne ne rend pas un produit dangereux. Il reste proposé, avec son score habituel.

### Garde-fous

| Risque | Garde-fou |
|---|---|
| Produit dangereux recommandé | exclusions dures, appliquées avant le score |
| Produit non vendable | stock à 0 → exclu |
| Information manquante lue comme « sûre » | `NULL` signalé, jamais valorisé |
| Recommandation inexplicable | raisons issues du calcul, historique des exclusions |
| Dérive médicale | aucun diagnostic ni traitement : message affiché et refus de l'assistant |
| Données réelles | catalogue et profils entièrement synthétiques |

### État d'avancement

| Élément | État |
|---|---|
| Moteur : éligibilité (ingrédients, produits à éviter, stock), M, E, U, 2–3 raisons, signalement des inconnus, poids validés et normalisés | **Fait**, à valider (J2–J5) |
| Catalogue de 40 produits et 15 profils synthétiques (`backend/data/`) | **Fait**, à relire (J1) |
| `/recommendations` provisoire, sans base de données | **Fait** |
| Exclusion de produits (`avoid_product`) dans le moteur | **Fait** |
| Tables et journal d'événements | À faire (G2, G5) |
| Règle de mise à jour après un retour (`reco/feedback.py`, fonction pure) | **Fait** et branchée dans le service de retour (`services/feedback.py`) (J6, G5) |
| `/simulate` | À faire (G7) ; le moteur est prêt : `recommend_full` sur une copie modifiée |
| Évaluation chiffrée (`docs/EVALUATION.md`, `make eval`) | **Fait**, à valider par Israel (J7) |
| Assistant RAG (aide à la lecture des fiches) | À faire, optionnel (J8) |

## 2. Vue d'ensemble

![Schéma PostgreSQL des jumeaux](schema.svg)

Version texte :

```
                 ┌────────────── twin_events (journal) ──────────────┐
                 │  id · twin · entity_id · type · payload · date    │
                 └───────▲───────────────▲───────────────▲───────────┘
                         │               │               │
   JUMEAU CLIENT         │   JUMEAU PRODUIT              │   JUMEAU COMMERCIAL (le salon)
   clients               │   product_twin                │   inventory
   client_twin (état)    │   suppliers                   │   orders · order_items
   client_twin_versions  │                               │   (indicateurs calculés)
   client_exclusions     │                               │
   feedback ─────────────┘                               │
                                                         │
   Une commande (POST /orders) met à jour le commercial ET le client dans la même transaction.
```

| Jumeau | Portée | Qui le modifie |
|---|---|---|
| Client | un par cliente | `profile_created`, `profile_updated`, `purchase_recorded`, `feedback_submitted` |
| Produit | un par produit | `product_upserted` (catalogue, rare) |
| Commercial | **un seul : le salon** | `order_placed`, `order_cancelled`, `restock`, `stock_adjusted` |

Le champ `stock` n'est pas dans `product_twin` : **`inventory` est la source de vérité**, le produit le lit par jointure.

**Comment `twin_events` se relie aux jumeaux.** Le lien est *logique*, pas une clé étrangère : un événement porte `twin` (client, produit, commercial), un `type` et un `payload` qui cite les identifiants concernés. L'application lit le type et met à jour les tables du jumeau correspondant.

| Événement(s) | Jumeau mis à jour | Tables touchées |
|---|---|---|
| `profile_created`, `profile_updated`, `feedback_submitted`, `purchase_recorded` | client | `client_twin`, `client_twin_versions`, `client_exclusions` |
| `product_upserted` | produit | `product_twin` |
| `order_placed`, `order_cancelled`, `restock`, `stock_adjusted` | commercial | `inventory`, `orders`, `order_items` |

Le produit et le commercial sont reliés par `inventory.product_id → product_twin.id` (1:1, le stock d'un produit) et par `order_items.product_id → product_twin.id` (1:N, ce qui a été vendu).

## 3. Schéma de base de données (PostgreSQL)

### Jumeau client

**`clients`** : `id` (UUID, PK), `display_name`, `created_at`.

**`client_twin`** (état courant, 1 ligne par client)

| Colonne | Type | Remarque |
|---|---|---|
| `client_id` | UUID PK, FK `clients` | |
| `version` | int | +1 à chaque modification |
| `hair_type` | text | `3C`, `4A`, `4B`, `4C`… |
| `porosity` | text | `basse` · `moyenne` · `haute` |
| `sensitive_skin` | bool | |
| `goals` | text[] | `hydratation`, `definition`… |
| `budget_max` | numeric NULL | |
| `prefers_african_makers` | bool | |
| `photo_consent` | bool | stretch uniquement |
| `updated_at` | timestamptz | |

**`client_twin_versions`** (historique) : `client_id`, `version`, `snapshot` (JSONB), `event_id` (FK `twin_events`), `created_at`. Clé primaire `(client_id, version)`. Une ligne est ajoutée à chaque changement d'état.

**`client_exclusions`** (ce que la cliente doit éviter, avec l'origine, pour pouvoir l'expliquer)

| Colonne | Type | Remarque |
|---|---|---|
| `id` | bigserial PK | |
| `client_id` | UUID FK | |
| `kind` | enum | `allergy` (déclarée) · `avoid_ingredient` (appris) · `avoid_product` (appris) |
| `value` | text | ingrédient (en minuscules) ou `product_id` |
| `source_event_id` | bigint FK `twin_events` | l'événement qui l'a créé |
| `created_at` | timestamptz | |

Contrainte d'unicité `(client_id, kind, value)`.

**`feedback`** : `id`, `client_id`, `product_id`, `order_id` NULL, `rating` (1 à 5), `irritation` (bool), `comment` NULL, `created_at`.

### Jumeau produit

**`suppliers`** : `id`, `name`, `country`, `is_african` (bool), `lead_time_days` (int).

**`product_twin`**

| Colonne | Type | Remarque |
|---|---|---|
| `id` | text PK | `p01`… |
| `name`, `category` | text | |
| `price` | numeric | |
| `hair_types` | text[] | `{"*"}` = tous |
| `porosities` | text[] | `{"*"}` = toutes |
| `tags` | text[] | `hydratation`, `sans-parfum`… |
| `ingredients` | text[] **NULL** | `NULL` = inconnu |
| `evidence` | smallint **NULL** | 0 à 3, `NULL` = inconnu |
| `african_maker` | bool | |
| `warnings` | text[] | |
| `supplier_id` | FK `suppliers` NULL | |

### Jumeau commercial

**`inventory`** (1 ligne par produit) : `product_id` PK/FK, `quantity` int **`CHECK (quantity >= 0)`**, `low_stock_threshold` int, `updated_at`.

**`orders`** : `id`, `client_id`, `status` (enum `paid` · `prepared` · `delivered` · `cancelled`), `total`, `created_at`.

**`order_items`** : `order_id`, `product_id`, `qty` (> 0), `unit_price`. Clé primaire `(order_id, product_id)`.

### Journal commun

**`twin_events`**

| Colonne | Type | Remarque |
|---|---|---|
| `id` | bigserial PK | l'ordre des événements |
| `twin` | enum | `client` · `product` · `commercial` |
| `entity_id` | text | client, produit, ou `salon` pour le commercial |
| `type` | text | voir catalogue ci-dessous |
| `payload` | JSONB | données de l'événement |
| `created_at` | timestamptz | |

Le journal est **en ajout seul** : on n'y modifie ni ne supprime jamais une ligne.

## 3 bis. Rôle de chaque table

Importance : **Critique** = sans elle, la démo ne marche pas · **Important** = nécessaire pour montrer les jumeaux et la boucle de rétroaction · **Secondaire** = peut être simplifiée ou coupée en cas de retard.

### Jumeau client

#### `clients`, importance : Secondaire
- **Rôle :** identité minimale d'une cliente (identifiant, nom d'affichage).
- **Pourquoi :** toutes les autres tables du client la référencent. Elle sépare l'identité de l'état du jumeau : on peut changer le profil sans toucher à l'identité.
- **Écrite par :** `profile_created`. **Lue par :** toutes les jointures client.
- **Si on coupe :** on fusionne `clients` dans `client_twin`. C'est un raccourci acceptable.

#### `client_twin`, importance : Critique
- **Rôle :** l'état **courant** du profil : cheveux, porosité, peau sensible, objectifs, budget, préférence pour les fabricants africains.
- **Pourquoi :** c'est ce que le moteur de recommandation lit pour calculer M et U. Sans elle, on ne peut pas personnaliser.
- **Écrite par :** `profile_created`, `profile_updated`. **Lue par :** `GET /clients/{id}/recommendations`, la vue « jumeau client ».
- **Point clé :** elle ne garde que le dernier état. L'historique est dans `client_twin_versions`.

#### `client_twin_versions`, importance : Important
- **Rôle :** une copie de l'état à chaque changement (`version` 1, 2, 3…), liée à l'événement qui l'a provoqué.
- **Pourquoi :** c'est la preuve visible que le jumeau **évolue**. On peut montrer au jury le profil avant et après un retour, et répondre à « pourquoi la recommandation a changé ? ».
- **Écrite par :** tout événement qui modifie `client_twin`. **Lue par :** `GET /twins/client/{id}` (vue historique).
- **Si on coupe :** on garde seulement `twin_events`, qui contient déjà les changements, mais la vue d'historique est moins simple à construire.

#### `client_exclusions`, importance : Critique
- **Rôle :** la liste de ce que la cliente doit éviter : allergies déclarées, ingrédients appris à partir de ses retours, produits qui l'ont irritée. Chaque ligne garde l'événement d'origine.
- **Pourquoi :** c'est la sécurité du système et le cœur de la boucle de rétroaction. Le moteur la lit pour **exclure** des produits (étape d'éligibilité). Après un retour négatif, c'est cette table qui fait changer la recommandation suivante.
- **Écrite par :** `profile_created` (allergies), `feedback_submitted` (apprentissage). **Lue par :** le moteur de recommandation.
- **Pourquoi une table et pas une liste dans `client_twin` :** pour garder la **raison** de chaque exclusion (« exclu à cause du retour n° 3 »), ce qui permet d'expliquer.

#### `feedback`, importance : Critique
- **Rôle :** le retour d'une cliente sur un produit : note de 1 à 5, irritation oui/non, commentaire.
- **Pourquoi :** sans elle, pas de boucle de rétroaction, qui est le livrable central du sujet (« enregistrer la rétroaction de l'utilisateur »). Elle se distingue de `twin_events` : `feedback` est la donnée métier lisible et interrogeable, l'événement est la trace du changement.
- **Écrite par :** `POST /feedback`. **Lue par :** la règle de mise à jour (§5) et le calcul des ingrédients suspects.

### Jumeau produit

#### `product_twin`, importance : Critique
- **Rôle :** la fiche du produit : ingrédients, usage, tags, niveau de preuve, prix, fabricant africain, avertissements, fournisseur.
- **Pourquoi :** c'est l'autre moitié du calcul de recommandation (M, E, U). Les colonnes `ingredients` et `evidence` acceptent `NULL` pour représenter l'**inconnu**, ce qui impose la règle « inconnu n'est pas sans risque » du sujet.
- **Écrite par :** `product_upserted` (chargement du catalogue, rare). **Lue par :** le moteur, la boutique, l'assistant RAG.
- **Point clé :** elle ne contient **pas** le stock, qui vient de `inventory`.

#### `suppliers`, importance : Secondaire
- **Rôle :** qui fournit le produit : nom, pays, fabricant africain ou non, délai de livraison.
- **Pourquoi :** elle permet de dire « commander chez X, livré en 5 jours » quand le stock est bas, et valorise les fabricants africains (un objectif cité dans le sujet).
- **Écrite par :** le chargement du catalogue. **Lue par :** le tableau de bord commercial.
- **Si on coupe :** on remplace par une colonne texte `supplier` sur le produit.

### Jumeau commercial (le salon)

#### `inventory`, importance : Critique
- **Rôle :** le stock courant de chaque produit, avec un seuil d'alerte.
- **Pourquoi :** c'est ce qui rend le jumeau commercial utile : un produit à 0 est exclu des recommandations, et un stock bas déclenche une alerte. La contrainte `quantity >= 0` interdit les stocks négatifs.
- **Écrite par :** `order_placed`, `order_cancelled`, `restock`, `stock_adjusted`. **Lue par :** le moteur (éligibilité), le tableau de bord, la simulation.
- **Point clé :** c'est la **source de vérité** du stock.

#### `orders`, importance : Critique
- **Rôle :** une commande d'une cliente : statut, total, date.
- **Pourquoi :** une commande est l'événement qui relie les jumeaux : elle baisse le stock **et** alimente l'historique d'achats du client. C'est le déclencheur de la boucle de la démo.
- **Écrite par :** `order_placed`, `order_cancelled`. **Lue par :** le tableau de bord, les ventes sur 7 jours.

#### `order_items`, importance : Critique
- **Rôle :** les lignes d'une commande : quel produit, quelle quantité, à quel prix.
- **Pourquoi :** une commande peut contenir plusieurs produits. Cette table permet de calculer la demande par produit (ventes sur 7 jours) et de restituer le stock si la commande est annulée. Le prix est copié ici, pour que l'historique ne change pas si le prix du produit change plus tard.
- **Écrite par :** `order_placed`. **Lue par :** les indicateurs de demande.

### Journal commun

#### `twin_events`, importance : Critique
- **Rôle :** le journal, en ajout seul, de tout ce qui change un jumeau : qui, quoi, quand, avec quelles données.
- **Pourquoi :** c'est ce qui distingue un jumeau d'une simple base de données : on garde **comment** on est arrivé à l'état. Il sert à expliquer, à montrer la boucle de rétroaction au jury et à reconstruire un état.
- **Écrite par :** tous les cas d'usage (commande, retour, profil, restock…), dans la même transaction que la mise à jour de l'état. **Lue par :** les vues d'historique, la démonstration.

## Récapitulatif

| Table | Jumeau | Importance | Si on manque de temps |
|---|---|---|---|
| `client_twin` | client | Critique | à garder |
| `client_exclusions` | client | Critique | à garder (cœur de la boucle) |
| `feedback` | client | Critique | à garder |
| `product_twin` | produit | Critique | à garder |
| `inventory` | commercial | Critique | à garder |
| `orders`, `order_items` | commercial | Critique | à garder |
| `twin_events` | journal | Critique | à garder |
| `client_twin_versions` | client | Important | simplifier : lire l'historique depuis `twin_events` |
| `clients` | client | Secondaire | fusionner dans `client_twin` |
| `suppliers` | produit | Secondaire | remplacer par une colonne texte |

## 4. Catalogue des événements

| Type | Jumeau | Payload (exemple) | Effet sur l'état |
|---|---|---|---|
| `profile_created` | client | `{"hair_type":"4B","porosity":"haute","sensitive_skin":true,"goals":["hydratation"],"budget_max":20,"allergies":["parfum"]}` | crée `client_twin` (v1) et les exclusions `allergy` |
| `profile_updated` | client | `{"budget_max":15}` | modifie les champs indiqués, `version` +1, nouvelle ligne `client_twin_versions` |
| `purchase_recorded` | client | `{"order_id":"…","product_ids":["p01"]}` | ajoute à l'historique d'achats (déduit de `orders`) |
| `feedback_submitted` | client | `{"product_id":"p02","rating":1,"irritation":true}` | voir règles §5, peut créer des exclusions |
| `order_placed` | commercial | `{"order_id":"…","client_id":"…","items":[{"product_id":"p01","qty":1}]}` | `inventory.quantity` − qty, crée `orders` et `order_items` |
| `order_cancelled` | commercial | `{"order_id":"…"}` | `quantity` + qty, `status = cancelled` |
| `restock` | commercial | `{"product_id":"p01","qty":20,"supplier_id":"s1"}` | `quantity` + qty |
| `stock_adjusted` | commercial | `{"product_id":"p01","new_quantity":17,"reason":"inventaire"}` | `quantity = new_quantity` |
| `product_upserted` | produit | fiche complète du produit | crée ou met à jour `product_twin` |

## 5. Règles de mise à jour

**Commande (`POST /orders`)**, dans une seule transaction :

```sql
-- 1. Retirer le stock seulement s'il est suffisant (0 ligne modifiée = refus)
UPDATE inventory SET quantity = quantity - :qty, updated_at = now()
WHERE product_id = :pid AND quantity >= :qty;
-- 2. INSERT orders, order_items
-- 3. INSERT twin_events (order_placed, jumeau commercial)
-- 4. INSERT twin_events (purchase_recorded, jumeau client)
```

La condition `quantity >= :qty` empêche deux clientes de commander la dernière unité. Si une étape échoue : `ROLLBACK`, rien n'est enregistré. La contrainte `CHECK (quantity >= 0)` sert de filet de sécurité.

**Retour client (`feedback_submitted`)**, règles validées par Jiresse (J6), implémentées dans `reco/feedback.py` :
- `irritation = true` → exclusion `avoid_product` pour ce produit, immédiate.
- Un ingrédient du produit devient `avoid_ingredient` seulement s'il est présent dans **au moins 2 produits distincts** ayant irrité la cliente, **absent de tous les produits qu'elle a notés ≥ 4**, ni `aqua`, ni présent dans plus de 35 % du catalogue.
- `rating ≤ 2` sans irritation → aucune exclusion, simplement enregistré.
- Produit sans liste d'ingrédients → signal « non attribué », aucun ingrédient exclu.
- Chaque exclusion garde son `source_event_id` : on peut expliquer « pourquoi ce produit n'est plus recommandé ».

**Contrat avec le service de Glan (G5).** Dans la transaction de `feedback_submitted`, le service appelle `exclusions_from_feedback(nouveau_retour, retours_precedents, produits_par_id, client=jumeau)` : la fonction est pure (aucun accès base) et renvoie la liste des `NewExclusion(kind, value, reason)` à insérer dans `client_exclusions` (avec `source_event_id`), avant d'incrémenter la version du profil. `kind` vaut `avoid_product` ou `avoid_ingredient`. Au chargement, le mapper met les lignes `avoid_product` dans `ClientTwin.excluded_product_ids`, et `allergy` + `avoid_ingredient` dans `allergies` / `disliked_ingredients`.

**Indicateurs commerciaux** : calculés à la lecture, **non stockés**.

| Indicateur | Calcul |
|---|---|
| Stock bas | `quantity <= low_stock_threshold` |
| Ventes sur 7 jours | `SUM(qty)` des `order_items` des commandes non annulées des 7 derniers jours |
| Jours de stock restants | `quantity / (ventes_7j / 7)`, ignoré si ventes_7j = 0 |

## 6. Simulation (`POST /simulate`)

1. Charger en mémoire l'état : jumeau client, produits, stock.
2. Appliquer les modifications demandées **à la copie** : `{"set_stock": {"p01": 0}}`, `{"weights": [0.2, 0.5, 0.3]}`, `{"budget_max": 15}`.
3. Appeler `recommend()` sur l'état d'origine, puis sur la copie.
4. Renvoyer `{"before": [...], "after": [...], "changes": [...]}`.

Aucune écriture en base ni dans `twin_events`.

## 7. Conception des modèles Python

Trois couches, chacune avec un seul rôle.

```
backend/app/
├─ db/models.py       # ORM SQLAlchemy : reflète les tables du §3
├─ schemas.py         # Pydantic : corps et réponses de l'API (contrat OpenAPI)
├─ events.py          # types d'événements (Pydantic) + fonctions d'application
├─ services/          # orders.py, feedback.py, simulate.py : une transaction par cas d'usage
└─ reco/models.py     # types du moteur (existants) : ClientTwin, ProductTwin, Weights, Recommendation
```

**Règle : le moteur ne connaît ni SQLAlchemy ni FastAPI.** On passe de l'ORM au moteur par deux fonctions de conversion :

```python
# services/mappers.py
def to_client_twin(row: ClientTwinRow, exclusions: list[ClientExclusionRow]) -> reco.ClientTwin: ...
def to_product_twin(row: ProductTwinRow, quantity: int) -> reco.ProductTwin: ...
```

Les événements sont des objets typés, un par type, distingués par `type` :

```python
# events.py (schéma)
class OrderItem(BaseModel):
    product_id: str
    qty: conint(gt=0)

class OrderPlaced(BaseModel):
    type: Literal["order_placed"] = "order_placed"
    order_id: UUID
    client_id: UUID
    items: list[OrderItem]

class FeedbackSubmitted(BaseModel):
    type: Literal["feedback_submitted"] = "feedback_submitted"
    client_id: UUID
    product_id: str
    rating: conint(ge=1, le=5)
    irritation: bool = False

Event = Annotated[OrderPlaced | FeedbackSubmitted | ..., Field(discriminator="type")]

def apply(session, event: Event) -> None:
    """Écrit la ligne twin_events, met à jour l'état, dans la transaction de l'appelant."""
```

Pour chaque jumeau : une table ORM, un schéma Pydantic de lecture, une conversion vers le type du moteur.

## 8. Correspondance API ↔ événements

| Endpoint | Événement(s) produit(s) |
|---|---|
| `POST /clients` | `profile_created` |
| `PUT /clients/{id}/profile` | `profile_updated` |
| `GET /twins/client/{id}` | lecture : état + `client_twin_versions` + derniers événements |
| `POST /orders` | `order_placed` + `purchase_recorded` |
| `POST /orders/{id}/cancel` | `order_cancelled` |
| `POST /stock/restock` | `restock` |
| `POST /feedback` | `feedback_submitted` |
| `GET /twins/commercial` | lecture : stock, commandes récentes, indicateurs |
| `GET /clients/{id}/recommendations` | lecture seule |
| `POST /simulate` | lecture seule |

## 9. Hors périmètre (à citer dans les « pistes d'amélioration »)

Gestion des fournisseurs au-delà d'une fiche, logistique et suivi de livraison, prévision de la demande, paiement, poids de recommandation propres à chaque cliente, apprentissage automatique (pas de données réelles).

## 10. Points à trancher avant de coder

1. **Glan** : migrations Alembic dès le départ, ou création des tables au démarrage pour la démo ?
2. **Glan** : l'identifiant des clients doit-il être un UUID ou un entier ? (UUID proposé.)
3. ~~**Jiresse** : valider la règle de retour client (§5).~~ **Tranché** : règle du §5, un produit irritant est exclu tout de suite, les ingrédients seulement après deux retours.
4. ~~**Jiresse** : ajouter `excluded_product_ids` au moteur et au type `ClientTwin`.~~ **Fait** (`reco/models.py`, `reco/engine.py`).
5. **Tous** : figer les noms de champs (§3) avant la publication du contrat OpenAPI (G1). *Le moteur n'a ajouté qu'un champ : `ClientTwin.excluded_product_ids` (liste d'identifiants), alimenté par les lignes `avoid_product`.*
6. ~~**Jiresse** : un seul retour négatif doit-il exclure les ingrédients suspects ?~~ **Tranché** : non, seulement après deux retours qui les partagent (§1 bis).
