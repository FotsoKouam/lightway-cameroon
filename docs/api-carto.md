# API du service cartographie et navigation

Service : `services/cartographie` (port 3002), joint via le gateway.

- **Base URL** : `/api/carto`. Les chemins indiqués ci-dessous sont complets
  (ex. `GET /api/carto/points`).
- **Authentification** : jeton d'accès JWT délivré par le service users, envoyé dans l'en-tête
  `Authorization: Bearer <accessToken>`. Sans jeton valide : `401 UNAUTHENTICATED`.
  Les endpoints d'administration exigent un compte `ADMINISTRATEUR` (sinon `403 FORBIDDEN`).
- **Format d'erreur** : identique à celui du service users.

  ```json
  {
    "code": "VALIDATION_ERROR",
    "message": "Des champs sont invalides.",
    "details": [{ "champ": "rayon", "message": "rayon doit être un nombre positif" }]
  }
  ```

  `details` (liste des champs invalides) et `retryAfterSeconds` sont facultatifs.
  Codes : `VALIDATION_ERROR` (400), `UNAUTHENTICATED` (401), `FORBIDDEN` (403),
  `NOT_FOUND` (404), `CONFLICT` (409), `INTERNAL_ERROR` (500).
- **Coordonnées** : WGS84 (GPS), degrés décimaux. Paramètre `bbox` = `ouest,sud,est,nord`.
  Les géométries renvoyées sont en GeoJSON (`[lng, lat]`).

## Règle

Chaque endpoint est décrit avec : **méthode, chemin, entrée** (paramètres, corps),
**sortie** (statut et corps) et **codes d'erreur**.
**Un endpoint absent de ce fichier n'est pas implémenté.** On complète ce fichier avant
(ou avec) le code, dans la même pull request.

Modèle à recopier pour détailler un endpoint :

```markdown
### GET /api/carto/exemple
- Accès : authentifié | administrateur
- Entrée : query `x` (obligatoire, nombre) ; corps : aucun
- Sortie : 200 `{ ... }`
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND
```

## Back A (Dev 1)

### Points routiers (CU12)

| Méthode | Chemin | Rôle | Détail |
|---|---|---|---|
| GET | `/api/carto/points?bbox=` | Points affichés dans la zone visible de la carte | à rédiger |
| POST | `/api/carto/points` | Créer un point routier | à rédiger |
| PATCH | `/api/carto/points/:id` | Modifier un point routier | à rédiger |
| PATCH | `/api/carto/points/:id/desactiver` | Désactiver un point routier | à rédiger |

### Catégories (CU13)

| Méthode | Chemin | Rôle | Détail |
|---|---|---|---|
| GET | `/api/carto/categories` | Lister les catégories | à rédiger |
| POST | `/api/carto/categories` | Créer une catégorie | à rédiger |
| PATCH | `/api/carto/categories/:id` | Modifier une catégorie | à rédiger |

### Zones dangereuses (CU14)

| Méthode | Chemin | Rôle | Détail |
|---|---|---|---|
| GET | `/api/carto/zones` | Lister les zones dangereuses | à rédiger |
| POST | `/api/carto/zones` | Créer une zone dangereuse | à rédiger |
| PATCH | `/api/carto/zones/:id` | Modifier une zone dangereuse | à rédiger |

### Hors connexion (CU09)

| Méthode | Chemin | Rôle | Détail |
|---|---|---|---|
| GET | `/api/carto/zones-horsligne` | Lister les zones téléchargeables | à rédiger |
| GET | `/api/carto/zones-horsligne/:id/paquet` | Télécharger le paquet complet d'une zone | à rédiger |
| GET | `/api/carto/zones-horsligne/:id/paquet?version=` | Télécharger seulement les changements depuis `version` (différentiel) | à rédiger |

## Back B (Dev 2)

| Méthode | Chemin | Rôle | Détail |
|---|---|---|---|
| GET | `/api/carto/lieux?q=` | Rechercher un lieu | à rédiger |
| POST | `/api/carto/trajets` | Calculer un trajet | à rédiger |
| GET | `/api/carto/trajets/:id/synthese` | Synthèse d'un trajet | à rédiger |
| POST | `/api/carto/trajets/:id/recalculer` | Recalculer un trajet | à rédiger |
| POST | `/api/carto/navigation/demarrer` | Démarrer une navigation ; renvoie l'`id` de la navigation | à rédiger |
| POST | `/api/carto/navigation/:id/position` | Envoyer la position pendant la navigation `:id` | à rédiger |
| POST | `/api/carto/navigation/:id/terminer` | Terminer la navigation `:id` | à rédiger |
| GET | `/api/carto/favoris` | Lister ses favoris | à rédiger |
| POST | `/api/carto/favoris` | Ajouter un favori | à rédiger |
| DELETE | `/api/carto/favoris/:id` | Supprimer un favori | à rédiger |

## Hors API métier

`GET /api/carto/health` → `200 { "status": "ok" }`. Via la passerelle, il exige un jeton comme toutes
les routes `/api/carto/*`. Directement sur le service (port 3002), `GET /health` répond la même chose
sans jeton (tests directs) ; `GET /api/health` est réservé à la sonde de santé de la passerelle.

## À valider avec le cahier d'analyse

Pistes proposées, **hors contrat** : elles ne sont pas implémentées. Une fois validées, elles
passent dans la section Back A ou Back B avec leur méthode, leur chemin et leur détail.

- Détail d'un point routier (clic sur un point de la carte)
- Désactivation d'une catégorie
- Désactivation d'une zone dangereuse
- Filtre des zones dangereuses par zone visible de la carte (bbox)
- Création et modification des zones hors ligne par un administrateur, regénération de leur paquet
- Détail d'un lieu
- Recherche inverse : adresse ou lieu correspondant à une position touchée sur la carte
- Trajet complet (géométrie et étapes), en plus de la synthèse
- Historique des trajets d'un utilisateur
- Renommage d'un favori
