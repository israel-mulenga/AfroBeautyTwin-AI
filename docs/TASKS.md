# AfroBeautyTwin-AI — Plan de tâches et validation

Hackathon J2I 2026 · Université Nouveaux Horizons · 10–12 décembre 2026
Dépôt : `git@github.com:israel-mulenga/AfroBeautyTwin-AI.git`
Équipe : Israel (DevOps / chef de projet) · Glan (backend) · Jiresse (IA) · Caleb (front)

Objectif unique : **un scénario complet qui marche de bout en bout** (profil → recommandations expliquées → commande → retour → jumeaux mis à jour).

---

## 0. Blocage : compte GitHub du hackathon suspendu

L'article 10 exige d'ajouter `hackathon@j2i-unhorizons.org` avant la première ligne de code. GitHub indique que ce compte est suspendu.

1. Capture d'écran du message d'erreur (date et heure visibles), à ranger dans `docs/`.
2. Mail à `info@j2i-unhorizons.org` :

```text
Objet : Équipe AfroBeautyTwin-AI – impossible d'ajouter hackathon@j2i-unhorizons.org (compte GitHub suspendu)

Bonjour,
Notre équipe (Projet 01, AfroBeautyTwin-AI) a créé son dépôt : https://github.com/israel-mulenga/AfroBeautyTwin-AI
GitHub refuse d'ajouter hackathon@j2i-unhorizons.org comme contributeur : le compte est signalé comme suspendu (capture jointe).
Pouvez-vous nous indiquer un autre compte GitHub à ajouter, ou la marche à suivre ?
En attendant, nous ne poussons aucun code, seulement le README et la documentation.
Cordialement, Israel Mulenga, chef d'équipe
```

3. En attendant la réponse : le dépôt ne contient que `README.md` et `docs/`. Le code se développe en local, commits locaux, **sans `git push`**. On pousse après la réponse.
4. Relancer par un second canal (WhatsApp, mentor sur place) et garder la preuve de chaque tentative.
5. Ne pas rendre le dépôt public et ne pas ajouter un autre compte sans accord écrit des organisateurs.

---

## Règles du règlement qui pèsent sur le plan

- **Art. 10** : Git et GitHub obligatoires ; Docker vivement recommandé.
- **Art. 7** : README avec les outils d'IA utilisés et leur usage ; liste des bibliothèques, images et datasets avec licences ; chaque membre sait expliquer le code présenté ; aucune donnée confidentielle d'un partenaire dans une IA en ligne ; projet non commencé avant le hackathon.
- **Art. 5** : les 4 membres présents à l'évaluation et au speech final.
- **Défi** : aide au choix de produits cosmétiques uniquement, aucun diagnostic ni traitement ; les informations inconnues sont signalées, jamais traitées comme preuve d'innocuité.

## Règle générale de validation

Une tâche est **VALIDE** seulement si :
1. Le critère « Validé quand » est démontré, pas seulement affirmé.
2. Le code est fusionné par PR relue par une autre personne (pendant le blocage : commité en local avec le même contrôle).
3. Le validateur indiqué a vu la preuve de ses propres yeux.

États : `À faire` → `En cours` → `À valider` → `VALIDÉ` (ou `BLOQUÉ`).

---

## Calendrier

| Jalon | Objectif | Critère de sortie |
|---|---|---|
| J1 (jeudi) | Fondations | Repo + Docker OK, contrat API publié, catalogue seed, ranking v1 testé, wizard avec mocks |
| J2 (vendredi) | Scénario complet de bout en bout vers 18 h | Profil, recos expliquées, commande, retour, jumeaux et stock mis à jour |
| J2 soir | Gel des fonctionnalités | Plus de nouvelle fonction après ce point |
| J3 (samedi) | Stabilisation et pitch | Démo répétée 3 fois, README complet, tag `v1.0` |

Point de 10 min toutes les 4 h : fait, bloquant, coupé.

Priorités : **Must** profil, éligibilité, ranking expliqué, stock par commande, boucle de retour, Docker, README. **Should** simulation, dashboard commercial, évaluation chiffrée. **Could** assistant RAG, mobile. **Won't** photos, Ditto, base vectorielle dédiée, paiement.
Ordre de coupe si retard : photos, RAG, dashboard commercial. Ne jamais couper la boucle de retour.

---

## Israel — DevOps / chef de projet

| État | ID | Problème | Solution | Validé quand (preuve) | Validateur |
|---|---|---|---|---|---|
| ☐ | **I1** | Compte du jury refusé | Mail à `info@`, capture, README seul poussé | Réponse écrite des organisateurs ou accès confirmé ; capture et mail archivés dans `docs/` | Équipe |
| ☐ | **I2** | Chacun pousse n'importe comment | `main` protégée, branche `dev`, une PR par fonctionnalité, 1 relecture, `feat/…` `fix/…` | PR test refusée sans relecture ; les 3 autres ont accès en écriture | Glan |
| ☐ | **I3** | « Ça marche chez moi » | `docker-compose.yml` (`db`, `api`, `web`) + `.env.example` | Sur un clone neuf, `docker compose up` donne l'API sur `/docs` et le front sur 5173 en moins de 5 min | Caleb |
| ☐ | **I4** | Régressions invisibles | GitHub Actions : lint + tests back + build front | PR cassée bloquée (CI rouge), PR saine au vert | Glan |
| ☐ | **I5** | Disqualification pour licences/IA non déclarées | `LICENSES.md` rempli au fil de l'eau ; section « Outils IA utilisés » dans le README | Chaque dépendance, image, dataset a sa licence ; chaque outil IA listé avec son usage | Jiresse |
| ☐ | **I6** | La démo plante le jour J | Déploiement en ligne (Render/Fly) + plan B local + vidéo de secours | URL publique qui répond ; `make demo-reset` remet la base à zéro en moins de 30 s | Tous |
| ☐ | **I7** | Pitch bâclé | Slides + script de démo (scénario d'Aïcha), 3 répétitions chronométrées | Démo de 5 min tenue 3 fois sans intervention technique ; chacun explique son bloc | Tous |

## Glan — Backend

| État | ID | Problème | Solution | Validé quand (preuve) | Validateur |
|---|---|---|---|---|---|
| ☐ | **G1** | Front et IA attendent le backend | Contrat OpenAPI publié en 2 h (schémas + exemples) | `openapi.json` committé ; Caleb et Jiresse confirment qu'ils peuvent travailler dessus | Caleb, Jiresse |
| ☐ | **G2** | Les jumeaux n'ont pas de forme commune | Modèles SQLAlchemy + migrations selon [DESIGN_TWINS.md](DESIGN_TWINS.md) (jumeaux client, produit, commercial, `twin_events`) | `alembic upgrade head` crée toutes les tables sur une base vide | Israel |
| ☐ | **G3** | Base vide, démo impossible | Script de seed (40 produits, 15 clients, stocks) | `make seed` en une commande ; 40 produits via `GET /products` | Jiresse |
| ☐ | **G4** | Le profil client doit évoluer | `POST /clients`, `PUT /clients/{id}/profile`, historique versionné | Modifier un profil crée une version ; `GET /twins/client/{id}` montre l'historique | Caleb |
| ☐ | **G5** | Les jumeaux ne se synchronisent pas | Journal d'événements : commande ou retour met à jour jumeau client et commercial | Une commande baisse le stock **et** ajoute une ligne `twin_events` ; test auto vert | Jiresse |
| ☐ | **G6** | Reco non reliée à l'application | `GET /clients/{id}/recommendations?weights=` appelle le module IA, renvoie score, explication, avertissements | Pour un profil donné, 3 produits ordonnés avec raisons ; aucun allergène ni rupture ; test auto | Jiresse |
| ☐ | **G7** | Impossible de comparer des interventions | `POST /simulate` (poids modifiés, produit en rupture), classement avant/après | Deux classements différents pour le même client, écart visible dans la réponse | Caleb |
| ☐ | **G8** | Bugs non détectés | Tests pytest du flux profil → reco → commande → retour | Suite verte en CI couvrant les 4 étapes | Israel |

## Jiresse — IA

| État | ID | Problème | Solution | Validé quand (preuve) | Validateur |
|---|---|---|---|---|---|
| ☐ | **J1** | Aucune donnée réelle | Catalogue synthétique (40 produits : INCI, usage, preuve 0-3, prix, fabricant africain) + 15 profils clients | JSON versionné, relu à la main, sans donnée réelle ni image protégée | Glan |
| ☐ | **J2** | Produit dangereux recommandé | Règles d'éligibilité : exclusion des allergènes déclarés et des ruptures | Tests unitaires : 100 % des cas allergène/rupture exclus | Glan |
| ☐ | **J3** | Classement opaque | Fonctions M, E, U ; score R = w1·M + w2·E + w3·U à poids configurables | Tests unitaires ; changer un poids change l'ordre dans le cas attendu | Glan |
| ☐ | **J4** | L'utilisateur ne comprend pas pourquoi | Explications par gabarit à partir des contributions de chaque terme | Chaque reco a 2 à 3 raisons lisibles, aucune ne contredit le score | Caleb |
| ☐ | **J5** | Données manquantes lues comme « sans risque » | Champ inconnu → « information non vérifiée », jamais de bonus de sécurité | Test : produit sans liste d'ingrédients signalé et non favorisé | Israel |
| ☐ | **J6** | Le retour ne change rien | Mise à jour du profil depuis le retour (irritation → pénalité sur l'ingrédient en cause) | Après un retour négatif, la reco suivante du même client change ; test auto | Glan |
| ☐ | **J7** | Pas de preuve que ça marche | Évaluation sur 15 profils : top-3 contre baseline (aléatoire, « populaires ») | Tableau de résultats chiffré, protocole décrit dans le README | Israel |
| ☐ | **J8** | Assistant qui sort du cadre | RAG sur fiches produits avec garde-fous, refus de tout diagnostic | 10 questions test : réponses sourcées, refus sur les questions médicales | Caleb |
| ☐ | **J9** *(stretch)* | Photos de profil | Extraction de traits par modèle de vision, avec consentement | Seulement après J1–J8 validés | — |

## Caleb — Front

| État | ID | Problème | Solution | Validé quand (preuve) | Validateur |
|---|---|---|---|---|---|
| ☐ | **C1** | On attend le backend | Vite/React/Tailwind, client API généré depuis OpenAPI, mocks | Appli démarrée avec les mocks, liste de produits affichée | Israel |
| ☐ | **C2** | Profil incomplet = mauvaises recos | Wizard de profil en 4 étapes avec validation | Profil complet créé via l'API réelle, erreurs affichées si champs invalides | Glan |
| ☐ | **C3** | L'utilisateur ne fait pas confiance aux recos | Cartes produits : raisons, badge de preuve, stock, avertissements « non vérifié » | 3 cartes complètes pour un client de démo, conformes à la réponse API | Jiresse |
| ☐ | **C4** | Le « jumeau » est invisible | Vue du jumeau client (profil, historique) | Un retour envoyé met à jour la vue sans rechargement manuel | Glan |
| ☐ | **C5** | Le salon ne voit pas ses opérations | Tableau de bord commercial (stocks, commandes, demande) | Une commande client fait baisser le stock affiché | Glan |
| ☐ | **C6** | Pas de démonstration d'intervention | Panneau de simulation : curseurs de poids, bouton « mettre en rupture » | Classement avant/après affiché côte à côte | Jiresse |
| ☐ | **C7** | Pas de boucle de retour | Écran de retour après achat (note, irritation oui/non, commentaire) | Envoi réussi, confirmation affichée, effet visible sur la reco suivante | Jiresse |
| ☐ | **C8** | Mobile cassé | Responsive, états de chargement/erreur, chat de l'assistant | Parcours complet sans défaut à 375 px | Israel |

---

## Scénario de démo (5 min)

1. Aïcha remplit son profil : cheveux crépus 4B, porosité haute, peau sensible, allergie au parfum.
2. 3 recos avec explications ; le produit fortement parfumé est exclu, avec la raison.
3. Elle commande ; le stock baisse en direct sur le dashboard commercial.
4. Simulation : le produit n°1 tombe en rupture, le classement se recalcule ; on change les poids et on montre l'écart.
5. Retour négatif sur un produit ; le jumeau change, la reco suivante aussi.
6. Slide finale : évaluation chiffrée, limites (données synthétiques, pas de diagnostic), pistes, soutien aux fabricants africains.

## Checklist finale (samedi matin)

- [ ] Scénario d'Aïcha déroulé sans erreur 3 fois de suite (I7)
- [ ] I1 résolu, ou preuve écrite de la démarche auprès des organisateurs
- [ ] README : lancement en une commande, architecture, outils IA, licences, limites
- [ ] Aucune donnée réelle ni secret dans le dépôt (vérifier `.env`)
- [ ] Les 4 membres savent expliquer le code présenté (art. 7)
- [ ] Les 4 membres présents à l'évaluation et au speech final (art. 5)
