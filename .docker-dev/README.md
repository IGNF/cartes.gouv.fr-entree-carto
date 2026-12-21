# Docker pour le dev

## Prerequis

docker compose v2.22 pour avoir le mode **watch**

## Utilisation en mode rapide

Lancer la commande du répertoire `root`:
`docker compose -f .docker-dev/docker-compose.yml watch`

Naviguer sur <http://localhost:1235>

A chaque modification du code, avec le mode **watch**, le container est reconstruit.

**NOTE1 :**
> utiliser Firefox pour l'authentification à cause des exceptions SSL !

**NOTE2 :**
> installation de docker compose 2.22 : <https://docs.docker.com/engine/install/ubuntu/#install-using-the-repository>

**NOTE3 :**
> les images doivent être construites au prealables !
> sinon, lancer avec l'option `docker compose up --build`

## Fonctionnement

Etapes par étapes :

* `docker network create web_dev` (facultatif)
  > tous les containers sont sur le même réseau

* dans le dossier du projet **cartes.gouv.fr-entree/.docker-dev/cartes** : `docker compose -f docker-compose.yml up -d --build`
  > creation du container : `cartesgouvfr-dev:8000`
  > exposé sur <http://localhost:9092>

:warning: Il faut le fichier .env de cartes.gouv.fr !!!

* dans le dossier du projet **cartes.gouv.fr-entree/.docker-dev/carto** :`docker compose -f docker-compose.yml watch`
  > creation du container : `cartesgouvfr-entree_carto-dev:8083`
  > exposé sur <http://localhost:8083/cartes>

* dans le dossier **racine** du projet **cartes.gouv.fr-entree/.docker-dev/proxy** : `docker compose -f .docker-dev/carto/docker-compose.yml up --build`
  > creation du container : `cartesgouvfr-nginx_proxy:80`
  > exposé sur <http://localhost:1235>

**INFO**
> les images des projets **cartes.gouv.fr** sont figées sur une version (tags dans les `docker-compose.yml`) :
>
> | image | tag |
> | --- | --- |
> | `ghcr.io/ignf/cartes.gouv.fr` | `0.17.2` |
> | `ghcr.io/ignf/cartes.gouv.fr-documentation` | `v0.18.0` |
> | `ghcr.io/ignf/geonetwork-ui` | `v1.7.4` |
>
> pour connaitre les dernières versions : `gh release list -R IGNF/<projet>`
> (attention au format du tag : `0.17.2` pour cartes.gouv.fr, `v...` pour les autres)

**NOTE (mise à jour depuis geonetwork-ui < 1.7)**
> la configuration du catalogue est désormais montée sur `/opt/default.toml`.
> Recréer le conteneur sans réutiliser ses anciens volumes :
> `docker compose -f .docker-dev/docker-compose.yml up -d -V --force-recreate catalog_dev`

## Matomo local

Stack Matomo (MariaDB + Matomo 5) pour visualiser les statistiques collectées par l'entrée carto (cf. [docs/statistiques-matomo.md](../docs/statistiques-matomo.md)).

1. lancer Matomo (installation automatique au 1er lancement) :
   `docker compose -f .docker-dev/matomo/docker-compose.yml up -d`
   > interface : <http://localhost:8084> (`admin` / `admin1234`)
   > site « Explorer les cartes (dev) » : `idSite=1`

2. lancer la stack de dev avec la collecte activée :
   `MATOMO_ENABLED=true docker compose -f .docker-dev/docker-compose.yml up -d --build`
   (ou `watch`, ou `.docker-dev/carto/docker-compose.yml` pour l'entrée carto seule)

3. naviguer sur <http://localhost:1235/explorer-les-cartes> et ajouter des couches depuis le catalogue

4. visualiser les collectes dans Matomo : voir [Howto : consulter les clics utilisateurs](#howto--consulter-les-clics-utilisateurs)

Variables (shell, ou fichier `.env` à côté du `docker-compose.yml` utilisé, ignoré par git) :

| variable | défaut | rôle |
| --- | --- | --- |
| `MATOMO_ENABLED` | `false` | active la collecte vers le Matomo local (`VITE_MATOMO_ENABLED` + `VITE_MATOMO_FORCE`) |
| `MATOMO_URL` | `http://localhost:8084` | URL du Matomo vue par le navigateur |
| `MATOMO_SITE_ID` | `1` | identifiant du site Matomo |

Sans `MATOMO_ENABLED=true`, aucune requête n'est émise (ni vers le Matomo local, ni vers matomo.ign.fr).
`VITE_MATOMO_FORCE` active la collecte hors production sans toucher à `VITE_GPF_CONTEXT` : Eulerian reste en mode dev.

**NOTE :**
> désactiver les bloqueurs de publicité (uBlock...) et le « Do Not Track » du navigateur :
> ils bloquent `matomo.js` ou l'envoi des événements.

Réinitialiser Matomo (supprime toutes les données) :
`docker compose -f .docker-dev/matomo/docker-compose.yml down -v`

### Howto : consulter les clics utilisateurs

Se connecter sur <http://localhost:8084> (`admin` / `admin1234`), site **Explorer les cartes (dev)**.

Ce qui est collecté par l'entrée carto :

| type | libellé dans Matomo | déclencheur |
| --- | --- | --- |
| page vue | `[Explorer]cartes.gouv.fr \| Explorer les cartes` | chargement / changement de route |
| événement | `[Explorer]Couches` - `ajout-catalogue` - `<nom de couche>$<service>` | case cochée dans le catalogue |
| lien sortant, téléchargement | URL cliquée | clic sur un lien externe ou un fichier |

#### 1. Vérifier qu'un clic est bien envoyé (navigateur)

Outils de développement → onglet **Réseau**, filtre `matomo.php` : chaque clic suivi produit une requête `POST` avec la réponse `204`.
Les paramètres `e_c` / `e_a` / `e_n` sont la catégorie, l'action et le nom de l'événement.

#### 2. Suivre un parcours en temps réel

**Visiteurs → Journal des Visites** : chaque visite liste ses pages vues et ses événements dans l'ordre, sans délai d'archivage.

```text
2 Actions - 10s
[Explorer]cartes.gouv.fr | Explorer les cartes
[Explorer]Couches - ajout-catalogue - ORTHOIMAGERY.ORTHOPHOTOS$WMTS
```

* **Afficher le profil du visiteur** : toutes les visites d'un même navigateur
* **Visiteurs → En temps réel** : compteur des visites et actions des dernières minutes

#### 3. Compter les clics par couche

**Comportement → Événements**, onglet **Catégories d'événement** :

1. la ligne `[Explorer]Couches` donne le nombre total d'ajouts de couches ;
2. sous le tableau, *La dimension secondaire est Action de l'événement* : cliquer sur **Passer à Nom d'événement** ;
3. déplier la ligne `[Explorer]Couches` : une ligne par couche, avec le nombre d'événements.

L'onglet **Noms d'événement** donne directement le classement des couches, toutes catégories confondues.

Les rapports du jour sont recalculés au plus toutes les 10 s : recharger la page pour voir les derniers clics.
Changer la période (jour, semaine, mois, plage de dates) avec le sélecteur de date en haut de page.

#### 4. Autres clics

* **Comportement → Liens sortants** et **Comportement → Téléchargements** : liens externes et fichiers cliqués
* **Comportement → Transitions** : pages précédentes et suivantes d'une page donnée

#### 5. Par l'API (export, scripts)

```bash
# jeton d'API (une fois)
TOKEN=$(curl -s --noproxy '*' http://localhost:8084/index.php \
  -d "module=API&method=UsersManager.createAppSpecificTokenAuth&format=json" \
  -d "userLogin=admin&passwordConfirmation=admin1234&description=dev" \
  | sed -E 's/.*"value":"([^"]+)".*/\1/')

# clics par couche (jour courant)
curl -s --noproxy '*' http://localhost:8084/index.php \
  -d "module=API&method=Events.getCategory&secondaryDimension=eventName&flat=1" \
  -d "idSite=1&period=day&date=today&format=json&showColumns=nb_events,nb_visits" \
  -d "token_auth=$TOKEN"
```

`nb_events` donne le nombre de clics, et `nb_visits` le nombre de visites distinctes. Autres méthodes utiles : `Live.getLastVisitsDetails` (journal des visites) et `Events.getName` (classement par nom).

#### Rien n'apparaît ?

* `docker exec cartesgouvfr-entree_carto-dev env | grep MATOMO` doit afficher `VITE_MATOMO_ENABLED=true` ; sinon, relancer la stack avec `MATOMO_ENABLED=true`
* la console du navigateur doit afficher `Analytics initialized successfully {environment: production, host: http://localhost:8084, ...}`
* désactiver le bloqueur de publicité et le « Do Not Track », vérifier l'absence du cookie `mtm_consent_removed` (refus du suivi)
* l'aperçu du tableau de bord peut être vide le temps du calcul des rapports : passer par le **Journal des Visites**

## Env

Pour l'image de **cartes.gouv.fr**, il faut completer le fichier d'environnement avec les bonnes clefs et secrets.

**NOTE :**
> Le fichier **.env.local** est à demander pour un deploiement de production.

## Auth

Sur gitHub, new Personnal Access Token (PAT) de type "Classique"

`-> Settings / Developer Settings / Tokens (Classic) ---> Generate new PAT`

Convertir le PAT en base 64

```bash
echo -n "{{githubUserName}}:{{PAT}}" | base64
```

Dans le fichier ~/.docker/config.json, ajouter :

```json
"auths": {
  "ghcr.io": {
    "auth": "{{PAT en base 64}}"
  }
}
```

## Liens utiles

Reverse Proxy

* <https://codingwithmanny.medium.com/create-an-nginx-reverse-proxy-with-docker-a1c0aa9078f1>
* <https://stackoverflow.com/questions/62562017/docker-compose-with-nginx-reverse-a-website-and-a-restful-api>
* <https://codingwithmanny.medium.com/deploying-reactjs-with-docker-ac16728c0896>

SSL

* <https://dimuthukasunwp.github.io/Articles/Hosting-multiple-sites-or-applications-using-Docker-and-NGINX-reverse-proxy-with-Letsencrypt-SSL.html>
* <https://www.freecodecamp.org/news/docker-nginx-letsencrypt-easy-secure-reverse-proxy-40165ba3aee2/>

HowTo

<https://pimylifeup.com/docker-nginx-reverse-proxy/#:~:text=In%20this%20tutorial%2C%20we%20will%20show%20you%20how,other%20web%20servers%20and%20handles%20requests%20from%20clients>

Dev

<https://docs.docker.com/compose/how-tos/file-watch/>
