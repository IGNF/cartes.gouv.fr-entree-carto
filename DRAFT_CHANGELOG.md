# Unreleased

<https://github.com/IGNF/cartes.gouv.fr-entree-carto/compare/v1.0.23...HEAD>

## 🔖 version 1.0.23 - __DATE__

### 🎉 Résumé

Amelioration de la recherche du catalogue et de la barre de recherche. Mise en conformité de certains critères RGAA.

### 💥 Breaking changes

### 📖 Changelog

#### ✨ [Ajout]

- Recherche : possibilité de rechercher des coordonnées directement dans la barre de recherche simple (#1368)

#### 🔨 [Evolution]

- Import de données : des flux WMS/WMTS privé peuvent être importés si leur sécurisaton le permet (#1353)
- Informations attributaires : un marker apparait à l'endroit selectionné (https://github.com/IGNF/geopf-extensions-openlayers/pull/607)
- Navigation : contrainte de la navigation à l'emprise de la carte (#1364)
- Header : Ajout des nouveaux services dans le header, commentés temporairement (#1377, #1391)
- Impression : menu pour choisir une échelle d'impression (#1376)
- Cartalog : amélioration de la recherche (#1348) (https://github.com/IGNF/geopf-extensions-openlayers/pull/657)
- Espace personnel : avertissement avant l'enregistrement d'une carte si des croquis ou calculs affichés ne sont pas enregistrés (#1387)
- Menu contextuel : ajout d'un bouton copier/coller devant les coordonnées renvoyées au clic droit (fix #1325, PR #1392)

#### 🔥 [Obsolète]

#### 🔥 [Suppression]

#### 🐛 [Correction]

- Menu contextuel : le marker d'adresse et coordonnées affiché au clic droit disparait quand on ferme le panel (#1352)
- Import de couche : l'accès aux informations attributaires est possible sur les couches importées (https://github.com/IGNF/geopf-extensions-openlayers/pull/646)
- Recherche avancée : controle de la validité des coordonnées saisis (#1365)
- Itinéraire/Isochrone : utilisation de la ressource bdtopo-valhalla pour tous les cas d'utilisation itinéraire/isochrone (#1365)
- Légendes : ajout description/alt pour image des légendes (RGAA) (#1276)
- Navigation : ajout de liens d'évitement (contenu principal, navigation, recherche, pied de page) et d'une zone de contenu principal `<main>` (RGAA) (#1256)
- Remontées d'anomalie : transmission des couches ajoutées à la carte au service d'anomalie (#1379)
- Espace personnel : l'enregistrement d'une carte n'échoue plus lorsqu'elle contient un croquis enregistré sans paramètre visible ou grayscale (#1387)
- Espace personnel : le nom de la carte est obligatoire, avec un message d'erreur explicite, et les boutons d'enregistrement ont des intitulés accessibles (RGAA) (#1387)
- Formulaires : mise en conformité RGAA des formulaires présents sur l'interface cartographique (#1386)
- Coordonnées de la souris : placement du marker fonctionnel dans tous les système de projections disponible (fix #1390, PR #1392)
- Barre de recherche : correction de la recherche des glaciers dans la barre de recherche (#1392)

#### 🔒 [Sécurité]

- Authentification sécurisée (#1354)
- Mise à jour version nginx (#1381)
- Mise à jour version viteJs (#1382)
