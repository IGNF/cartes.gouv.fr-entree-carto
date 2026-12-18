# Statistiques Matomo

L'entrée carto envoie à Matomo (`https://matomo.ign.fr`, site `11`) :

- les **pages vues** (déjà en place) ;
- un **événement de consultation de couche**, envoyé à chaque ajout d'une couche sur la carte depuis le catalogue.

Cet événement est envoyé par `trackEvent()` du plugin [src/plugins/Matomo.js](../src/plugins/Matomo.js).

## Activation et désactivation

La collecte n'a lieu que si **toutes** les conditions suivantes sont réunies :

| Condition | Source |
| --- | --- |
| `VITE_MATOMO_ENABLED` n'est pas à `"false"` | fichiers `env/.env.*` |
| l'environnement est `production` | `VITE_GPF_CONTEXT="production"` (ou `VITE_MATOMO_FORCE="true"`) |
| l'utilisateur n'a pas refusé le suivi | cookie `mtm_consent_removed`, posé par la page `/cookies` du portail |

Si une condition n'est pas remplie, aucun script Matomo n'est chargé et aucune requête n'est émise.

Pour couper la collecte en production, passer `VITE_MATOMO_ENABLED="false"` dans `env/.env.production`, puis reconstruire l'application.

### Mode debug

Avec `VITE_MATOMO_DEBUG="true"`, hors production uniquement, chaque événement est écrit dans la console (`console.debug('[matomo] trackEvent', …)`) **sans être envoyé**. Ce mode est activé dans `env/.env.development-local`.

### Tester avec un Matomo local

`VITE_MATOMO_FORCE="true"` active la collecte hors production, sans toucher à `VITE_GPF_CONTEXT` (qui piloterait aussi Eulerian). Une stack Matomo prête à l'emploi est fournie dans [.docker-dev/matomo](../.docker-dev/matomo) : voir le [README de .docker-dev](../.docker-dev/README.md#matomo-local).

## Événement collecté

| Catégorie | Action | Nom | Déclencheur |
| --- | --- | --- | --- |
| `[Explorer]Couches` | `ajout-catalogue` | `name$service` | case cochée dans le catalogue ([CatalogManager.vue](../src/components/carte/control/CatalogManager.vue)) |

Le nom est `<nom de la couche>$<type de service>`. Le type de service est celui transmis par le catalogue : la partie qui suit le dernier `:` de l'identifiant de la couche (`WMTS`, `WMS`, `TMS`…).

Exemple de nom : `ORTHOIMAGERY.ORTHOPHOTOS$WMTS`.

Ce n'est pas l'identifiant interne de la couche dans l'application (`ORTHOIMAGERY.ORTHOPHOTOS$GEOPORTAIL:OGC:WMTS`) : il faut en tenir compte pour rapprocher les statistiques de la configuration des couches.

### Pourquoi le préfixe `[Explorer]` ?

Le site Matomo `11` est **commun à plusieurs applications**, toutes hébergées sur le même domaine `cartes.gouv.fr`. Seul le chemin de l'URL les distingue (ex. `/explorer-les-cartes/`).

Sans préfixe, deux applications qui enverraient une catégorie `Couches` verraient leurs chiffres additionnés dans le rapport « Événements ». Filtrer par URL n'est pas suffisant en pratique :

- il faut penser à appliquer un segment à chaque consultation, car le rapport n'est pas segmenté par défaut ;
- selon la configuration de l'archivage, un segment créé après coup peut demander un retraitement des données passées par l'administrateur.

Le préfixe `[Explorer]` rend chaque événement identifiable **dans tous les rapports, sans segment et sans configuration côté serveur**. Il reprend la convention déjà en place pour les titres de page, préfixés par `[Explorer]` dans le plugin.

Règles :

- toute nouvelle catégorie de l'entrée carto doit être préfixée par `[Explorer]` ;
- les catégories sont centralisées dans la constante `MATOMO_CATEGORIES` de [src/plugins/Matomo.js](../src/plugins/Matomo.js) : ne pas écrire de libellé en dur dans les composants.

Le filtre par URL reste possible en complément : par exemple, un segment « URL de l'action contient `/explorer-les-cartes` ». Le libellé exact du critère dépend de la version de Matomo.

Ce qui n'est **pas** collecté :

- les couches ajoutées au chargement (permalien, préférences locales) ;
- les suppressions de couches ;
- les couches importées ou issues de favoris ;
- la navigation dans le catalogue et l'usage des outils.

Aucune donnée personnelle n'est envoyée : ni texte saisi, ni coordonnées, ni nom de document.

## Prérequis côté serveur Matomo

Vérifier l'anonymisation des adresses IP : c'est une condition de l'exemption de consentement de la CNIL.

## Exploitation (Reporting API)

Dans l'interface : **Comportement → Événements → Catégories d'événements → `[Explorer]Couches`**, puis afficher la dimension secondaire « Nom d'événement ».

Par l'API :

```text
# couches les plus consultées (catégorie [Explorer]Couches, détail par nom de couche)
index.php?module=API&method=Events.getCategory&secondaryDimension=eventName&flat=1&filter_pattern=%5E%5C%5BExplorer%5C%5DCouches&idSite=11&period=month&date=today&format=csv&token_auth=…
```

`filter_pattern` est une expression régulière : les crochets du préfixe sont échappés (`^\[Explorer\]Couches`), puis encodés dans l'URL. Chaque ligne du résultat a pour libellé `[Explorer]Couches - <name$service>`.

Les métriques se lisent ainsi :

- `nb_events` : nombre total d'ajouts de la couche ;
- `nb_visits` : nombre de visites distinctes qui ont ajouté la couche.

## Performances

- `trackEvent` ajoute seulement un élément au tableau `_paq` (moins de 0,1 ms).
- L'envoi passe par `sendBeacon` : une requête POST d'environ 1 Ko, réponse `204` sans contenu, non bloquante.
- Il y a un seul événement par couche ajoutée.
- Quand la collecte est désactivée, le coût est nul (aucun script, aucune requête).
