# Script de démonstration : 5 minutes

Scénario : **Aïcha** (cheveux 4B, peau sensible, allergique au parfum, budget 20 $) choisit un soin, le commande, le salon le prépare, puis elle signale une irritation et son jumeau s'adapte. Une seule histoire montre les **trois jumeaux** : client, produit, commercial.

Tout est fictif : clientes, produits, fournisseurs et ventes sont synthétiques. La plateforme aide à choisir des cosmétiques, elle ne pose aucun diagnostic et ne propose aucun traitement.

## Avant de commencer (15 minutes avant)

1. `.env` contient `SALON_EMAIL`, `SALON_PASSWORD` et `DEMO_PASSWORD` (lignes de `.env.example`). **Changez ces valeurs avant le jury** : `.env.example` est public.
2. `make up`, attendre « Application startup complete », puis dans un autre terminal `make demo-reset`.
3. Deux **onglets séparés** du même navigateur (la connexion est propre à chaque onglet) :
   - onglet **Cliente** : `http://localhost:5173/connexion`
   - onglet **Salon** : `http://localhost:5173/salon/connexion`
4. Connectez-vous à l'avance dans les deux, puis revenez à l'accueil de chacun. Gardez le mot de passe sous la main, hors écran partagé.
5. Vérifiez que **Mes soins** d'Aïcha affiche : 1. lait corps mangue, 2. après-shampoing karité, 3. leave-in hydratant. Sinon : `make demo-reset`.

| Compte | E-mail | Rôle |
|---|---|---|
| Aïcha | `aicha@example.com` | cliente |
| Mireille | `mireille@example.com` | cliente (secours) |
| Salon | `salon@example.com` | salon |

Mot de passe : voir votre `.env` (`DEMO_PASSWORD` pour les clientes, `SALON_PASSWORD` pour le salon).

## Le déroulé

| Temps | Qui parle | Écran | Ce qu'on dit et fait |
|---|---|---|---|
| 0:00 | Chef d'équipe | Accueil | Le problème : un salon dont les clientes ne trouvent pas les produits adaptés à leurs cheveux, et dont les stocks ne suivent pas les besoins. Notre réponse : **trois jumeaux numériques** qui apprennent. |
| 0:30 | IA | **Comment ça marche** (page publique) | Un jumeau compare les soins à un profil : un proposé, un écarté, un à vérifier. Insister : **le moteur dit pourquoi**, et un ingrédient inconnu est signalé, jamais présumé sans risque. |
| 1:00 | Front | Onglet Cliente, **Mon jumeau** (Aïcha) | Ses réponses deviennent des règles : « Comment il choisit vos soins ». Montrer « Ce qui compte le plus pour vous » : les trois poids du score (profil, préférences, preuves) que la cliente règle elle-même. |
| 1:45 | IA | **Mes soins** | Trois soins, avec les raisons et « Score 91 sur 100, voir le calcul ». Les deux premiers sont **à égalité** : départagés par le niveau de preuve, puis le prix. Ouvrir « Produits écartés » : l'allergie au parfum, la rupture de stock. |
| 2:30 | IA | **Et si ?** | Toucher le premier soin : « et s'il était épuisé ? ». Le classement se refait sous les yeux, **sans rien enregistrer**. C'est la comparaison d'interventions. |
| 3:00 | Back | Onglet Cliente : **Commander** l'après-shampoing karité (2e) | Une commande met à jour le stock et le jumeau commercial. |
| 3:15 | Back | Onglet **Salon** : **Tableau de bord** | « Ce que vos clientes attendent » : ce que les jumeaux placent en tête, face au stock. Dans le tableau des stocks, la colonne **Réapprovisionnement** dit « À commander maintenant » quand un article est épuisé ou sera épuisé avant la livraison de son fournisseur. Puis **Commandes** → « À préparer » → **Marquer préparée**. |
| 3:35 | Front | Onglet Cliente : **Mes achats** | « Commande préparée » apparaît seule en quelques secondes : les deux jumeaux sont synchronisés. |
| 3:50 | IA | **Mes achats → Donner mon avis** | Note 1, irritation : **oui**. « Ce produit ne vous sera plus proposé. » Règle : un seul retour exclut le **produit**, jamais un ingrédient (il en faut deux produits irritants qui le partagent). |
| 4:15 | Tous | **Voir mes nouveaux soins**, puis **Mon jumeau** | Le classement a changé (1. lait corps, 2. leave-in, 3. crème karité). Le jumeau est passé en **version 2**, « Son histoire » raconte pourquoi. |
| 4:35 | Salon | Onglet Salon : tableau de bord | « Retours à surveiller » : le produit, 1 irritation, note 1 sur 5. La page **Avis** donne la liste complète, avec le commentaire de la cliente. La boucle est fermée : **retour cliente → jumeau client → jumeau commercial**. |
| 4:50 | Chef d'équipe | Conclusion | Ce qui est vrai : explicable, sans diagnostic, données fictives, comptes protégés (la cliente ne voit que ses données, le salon seul gère le stock). La suite : plus de fournisseurs, assistant multilingue. |

## Si quelque chose ne va pas

- **Un écran ne répond pas** : « Réessayer » dans la page. Sinon `make demo-reset`, reconnecter l'onglet.
- **Le réseau tombe** : la démo est locale (Docker), elle n'en dépend pas. Vidéo de secours à lancer si le site ne s'ouvre pas.
- **Une commande échoue (« épuisé »)** : le salon réapprovisionne depuis le tableau de bord (« Réapprovisionner »), ou choisir le 3e soin.
- **Mauvais état de départ** : `make demo-reset` remet la base à zéro (comptes de démo compris), puis se reconnecter.

## Questions probables du jury

| Question | Réponse courte |
|---|---|
| Pourquoi pas un modèle à la Netflix ? | Pas de données réelles ni d'historique : un classement **explicable** R = w1·M + w2·E + w3·U est plus sûr et plus honnête ici (`docs/DESIGN_TWINS.md`). |
| Comment sont réglés les poids ? | Par la cliente, sur son jumeau, ou par essai dans « Et si ? ». Mesure dans `docs/EVALUATION.md` : 0 recommandation dangereuse, devant deux références naïves. |
| Et si un ingrédient est inconnu ? | Signalé, avec un avertissement, sans bonus. Jamais présenté comme sans risque. |
| Les données sont-elles réelles ? | Non : 15 profils, 46 produits, fournisseurs et ventes **synthétiques**. |
| Sécurité ? | Comptes avec mot de passe haché, jeton signé qui expire, chaque cliente n'accède qu'à ses données, l'espace salon a son propre compte. |
| Qui a fait quoi ? | Jiresse : moteur et données. Glan : API et base. Israël : Docker, CI, intégration, sécurité. Caleb : interface. Chacun explique son code (article 7). |
| Outils d'IA utilisés ? | Listés avec leurs licences dans le README (article 7). |

## À répéter

Trois répétitions chronométrées, avec `make demo-reset` entre chaque. Visez 4 min 30 pour garder une marge. Chacun s'entraîne à sa partie, et à reprendre la parole si un collègue est coupé.
