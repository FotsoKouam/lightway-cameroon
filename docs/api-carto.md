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
  `CONSENTEMENT_REQUIS` (403, consentement `COLLECTE_POSITION` absent : le mobile affiche
  l'écran de consentement), `NOT_FOUND` (404), `CONFLICT` (409), `TOO_MANY_REQUESTS` (429,
  voir « Limites de débit »), `INTERNAL_ERROR` (500), `SERVICE_UNAVAILABLE` (503, dépendance
  indisponible : base de données, OSRM, ou service users au-delà du consentement gardé en
  cache 5 minutes ; le service lui-même reste en marche).
- **Réessayer** : une réponse 429, ou 503 pour cause de base indisponible, porte
  `retryAfterSeconds` et l'en-tête `Retry-After` (secondes à attendre avant de réessayer).
- **Validation** : un seul message par champ invalide dans `details` (la première règle non
  respectée). Corps JSON de plus de 16 ko : `413 VALIDATION_ERROR`.
- **Identifiant de requête** : chaque réponse, y compris d'erreur, porte l'en-tête
  `X-Request-Id`. Celui transmis par la passerelle est repris s'il est valide (1 à 128
  caractères parmi lettres, chiffres, `.`, `_`, `-`), sinon le service en crée un. Il figure
  dans les logs d'erreur du service : le citer quand on signale un problème.
- **Limites de débit** (par compte, fenêtre d'une minute) : au-delà,
  `429 TOO_MANY_REQUESTS`. Compteurs dans Redis ; si Redis est indisponible, aucune limite
  n'est appliquée.

  | Route | Limite |
  |---|---|
  | `GET /api/carto/lieux` | 30 par minute |
  | `POST /api/carto/trajets` | 10 par minute |
  | `POST /api/carto/trajets/:id/recalcul` | 20 par minute |
  | `GET /api/carto/zones-horsligne/:id/paquet` | 30 par minute |
- **Coordonnées** : WGS84 (GPS), degrés décimaux. Paramètre `bbox` = `ouest,sud,est,nord`.
  Un point isolé s'écrit `{ "lat": 3.8667, "lng": 11.5167 }`. Les géométries (lignes,
  polygones) sont en GeoJSON (`[lng, lat]`).
- **Unités et dates** : distances en mètres, durées en secondes, caps en degrés (0 à 359,
  0 = nord, sens horaire), dates en ISO 8601 UTC (`2026-12-30T19:00:00.000Z`).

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

## Back B (Dev 2)

Le hors connexion côté serveur (CU09) est passé du Back A au Back B (décision de l'équipe) :
les paquets lisent les points routiers et les zones dangereuses via les requêtes du Dev 1.

| Méthode | Chemin | Rôle | Détail |
|---|---|---|---|
| GET | `/api/carto/lieux?q=` | Rechercher un lieu (CU06) | ci-dessous |
| GET | `/api/carto/favoris` | Lister ses favoris | ci-dessous |
| POST | `/api/carto/favoris` | Ajouter un favori | ci-dessous |
| DELETE | `/api/carto/favoris/:id` | Supprimer un favori | ci-dessous |
| POST | `/api/carto/trajets` | Préparer un trajet : itinéraire, instructions, synthèse (CU07) | ci-dessous |
| GET | `/api/carto/trajets/:id/synthese` | Synthèse préventive d'un trajet | ci-dessous |
| POST | `/api/carto/trajets/:id/demarrer` | Démarrer la navigation (CU08) | ci-dessous |
| POST | `/api/carto/trajets/:id/recalcul` | Recalculer l'itinéraire après un écart | ci-dessous |
| PATCH | `/api/carto/trajets/:id` | Terminer ou abandonner le trajet | ci-dessous |
| GET | `/api/carto/zones-horsligne` | Lister les zones téléchargeables (CU09) | ci-dessous |
| GET | `/api/carto/zones-horsligne/:id/paquet` | Télécharger le paquet complet d'une zone | ci-dessous |
| GET | `/api/carto/zones-horsligne/:id/paquet?version=` | Télécharger seulement les changements depuis `version` (différentiel) | ci-dessous |

Il n'y a pas de ressource « navigation » séparée : le trajet porte tout son cycle de vie.
Le suivi position par position (distance restante, durée, prochaine manœuvre, détection
d'écart) se fait **sur le téléphone**, à partir des instructions reçues, sans échange réseau
chaque seconde. Le serveur n'est appelé qu'au démarrage, au recalcul et à la fin.

### Objets communs

**Lieu**

```json
{
  "id": 1542,
  "nom": "Total Mvan",
  "type": "STATION_SERVICE",
  "position": { "lat": 3.8245, "lng": 11.5213 },
  "adresse": "Mvan, Yaoundé",
  "distanceMetres": 850
}
```

- `type` (TypeLieu) : `VILLE`, `QUARTIER`, `RUE`, `ENTREPRISE`, `STATION_SERVICE`, `HOTEL`,
  `HOPITAL`, `POSTE_SECOURS`, `PEAGE`, `AIRE_REPOS`, `AUTRE`.
- `adresse` peut valoir `null`.
- `distanceMetres` n'est présent que si la requête fournit `lat` et `lng`.
- La table des lieux est remplie à partir de l'extrait OSM (même import que le réseau
  routier) ; Nominatim ne sert qu'à compléter la recherche libre.

**Favori**

```json
{
  "id": 12,
  "nom": "Maison",
  "lieu": { "id": 1542, "nom": "Total Mvan", "type": "STATION_SERVICE",
            "position": { "lat": 3.8245, "lng": 11.5213 }, "adresse": "Mvan, Yaoundé" },
  "dateCreation": "2026-12-30T19:00:00.000Z"
}
```

**Instruction** (une manœuvre de guidage)

```json
{
  "ordre": 3,
  "type": "ROND_POINT",
  "texteFr": "Au rond-point, prenez la 2e sortie sur la N3",
  "texteEn": "At the roundabout, take the 2nd exit onto N3",
  "nomRoute": "N3",
  "position": { "lat": 3.8701, "lng": 11.4982 },
  "sortieRondPoint": 2,
  "distanceMetres": 1200,
  "dureeSecondes": 95
}
```

- `type` (TypeManoeuvre) : `DEPART`, `TOUT_DROIT`, `TOURNER_GAUCHE`, `TOURNER_DROITE`,
  `SERRER_GAUCHE`, `SERRER_DROITE`, `DEMI_TOUR`, `ROND_POINT`, `SORTIE_ROND_POINT`, `PEAGE`,
  `ARRIVEE`.
- `position` : endroit où s'effectue la manœuvre.
- `distanceMetres` et `dureeSecondes` : parcours **après** cette manœuvre, jusqu'à la suivante
  (0 pour `ARRIVEE`).
- `nomRoute` et `sortieRondPoint` peuvent valoir `null`.
- Les deux langues sont toujours fournies ; le mobile choisit selon la langue du profil.

**Synthese** (résumé préventif du trajet)

```json
{
  "distanceMetres": 241300,
  "dureeEstimeeSecondes": 14520,
  "peages": 1,
  "zonesDangereuses": 7,
  "pointsRoutiers": {
    "total": 12,
    "parFamille": [
      { "famille": "SIGNALISATION", "nombre": 5 },
      { "famille": "INFRASTRUCTURE", "nombre": 4 },
      { "famille": "CONTROLE", "nombre": 3 }
    ]
  },
  "lieux": { "stationsService": 8, "airesRepos": 2, "hopitaux": 3, "hotels": 5 },
  "travaux": null,
  "controlesSignales": null,
  "zonesAccidentogenes": null,
  "meteo": null,
  "dateCalcul": "2026-12-30T19:00:00.000Z"
}
```

- Points routiers comptés : à moins de 50 m de l'itinéraire **et** concernant le sens de
  circulation. Péages et vitesses : tronçons à moins de 30 m. Lieux : à moins de 2 km.
- En attendant les tronçons à péage du Dev 1, `peages` compte les postes de péage de
  l'extrait OSM (lieux de type `PEAGE`) à moins de 30 m de l'itinéraire.
- Les codes de `famille` sont ceux des catégories du Dev 1 (section Catégories).
- `null` = information non disponible : phase non encore réalisée (`travaux` et
  `controlesSignales` en phase 2, `zonesAccidentogenes` et `meteo` en phase 3) ou service
  concerné momentanément indisponible. La partie statique est toujours présente.
- La synthèse est calculée à la préparation du trajet, puis conservée telle quelle.

**Trajet**

```json
{
  "id": 87,
  "statut": "PREPARE",
  "depart": { "lat": 3.8667, "lng": 11.5167 },
  "destination": { "id": 1542, "nom": "Total Mvan", "type": "STATION_SERVICE",
                   "position": { "lat": 3.8245, "lng": 11.5213 }, "adresse": "Mvan, Yaoundé" },
  "distanceMetres": 241300,
  "dureeEstimeeSecondes": 14520,
  "geometrie": { "type": "LineString", "coordinates": [[11.5167, 3.8667], [11.5170, 3.8660]] },
  "instructions": [],
  "synthese": {},
  "nbRecalculs": 0,
  "distanceParcourueMetres": null,
  "dateCreation": "2026-12-30T19:00:00.000Z",
  "dateDebut": null,
  "dateFin": null
}
```

- `statut` (StatutTrajet) : `PREPARE`, `EN_COURS`, `TERMINE`, `ABANDONNE`. Seules transitions
  permises : `PREPARE → EN_COURS` (démarrer), puis `EN_COURS → TERMINE` ou
  `EN_COURS → ABANDONNE`. Toute autre transition : `409 CONFLICT`.
- `geometrie` : tracé simplifié pour l'affichage (l'exemple est tronqué).
- `instructions` : liste d'objets Instruction, dans l'ordre ; `synthese` : objet Synthese.
- Un trajet n'est visible que par son conducteur : celui d'un autre compte répond
  `404 NOT_FOUND`.
- Conservation : un trajet est supprimé automatiquement 12 mois après sa création. Aucune
  position n'est conservée en dehors d'un trajet consentant.

### GET /api/carto/lieux

- Accès : authentifié
- Entrée : query `q` (obligatoire, texte de 3 à 100 caractères) ; `lat` et `lng` (facultatifs,
  à fournir ensemble, nombres ; servent au tri par distance) ; `limite` (facultatif, entier de
  1 à 20, 10 par défaut) ; corps : aucun
- Sortie : 200 `{ "resultats": [Lieu, ...] }`, triés par pertinence puis par distance.
  Liste vide si rien ne correspond.
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 429 TOO_MANY_REQUESTS
- Comportement :
  - Recherche tolérante aux fautes et aux accents (« mvan », « MVAN », « mvn » trouvent Mvan).
  - Si la base locale donne moins de 5 résultats pertinents (ou moins de `limite` si
    `limite` < 5), la recherche est complétée par Nominatim ; les nouveaux lieux sont
    enregistrés pour les recherches suivantes (type `AUTRE` s'ils n'entrent dans aucune
    catégorie, par exemple une université).
  - Les réponses sont gardées 1 heure en cache (même texte, même secteur d'environ 5 km,
    même `limite`). `distanceMetres` est recalculée à chaque requête.
  - Si Nominatim ou le cache est indisponible, la réponse contient les résultats locaux
    (jamais de 503 pour la recherche) ; elle n'est alors gardée que 5 minutes. Le serveur
    public Nominatim est limité à 1 requête par seconde : au-delà, même comportement.
  - Côté mobile : attendre 300 ms après la dernière frappe avant d'appeler (debounce).

### GET /api/carto/favoris

- Accès : authentifié
- Entrée : aucune
- Sortie : 200 `{ "favoris": [Favori, ...] }`, du plus récent au plus ancien
- Erreurs : 401 UNAUTHENTICATED

### POST /api/carto/favoris

- Accès : authentifié
- Entrée : corps `{ "nom": "Maison", "idLieu": 1542 }` ; `nom` obligatoire (1 à 50
  caractères), `idLieu` obligatoire (entier, lieu existant, par exemple issu de la recherche)
- Sortie : 201 Favori
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND (lieu inexistant),
  409 CONFLICT (nom déjà utilisé, ou lieu déjà en favori pour ce compte)

### DELETE /api/carto/favoris/:id

- Accès : authentifié
- Entrée : paramètre `id` (entier) ; corps : aucun
- Sortie : 204 (sans corps)
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND (favori inexistant ou
  appartenant à un autre compte)

### POST /api/carto/trajets

- Accès : authentifié
- Entrée : corps `{ "depart": { "lat": 3.8667, "lng": 11.5167 }, "idLieuDestination": 1542,
  "cap": 270 }`
  - `depart` obligatoire : position actuelle, à l'intérieur du Cameroun (lat 1,6 à 13,1 ;
    lng 8,4 à 16,2)
  - `idLieuDestination` obligatoire : entier, lieu existant
  - `cap` facultatif : entier de 0 à 359, direction actuelle du véhicule (évite un départ
    à contresens)
- Sortie : 201 Trajet (statut `PREPARE`, avec `instructions` et `synthese` complètes)
- Erreurs :
  - 400 VALIDATION_ERROR
  - 401 UNAUTHENTICATED
  - 403 CONSENTEMENT_REQUIS : le compte n'a pas accordé `COLLECTE_POSITION`
  - 404 NOT_FOUND : lieu de destination inexistant (« Lieu de destination introuvable. »),
    aucun itinéraire possible (« Destination hors de la zone couverte »), ou position de
    départ à plus d'1 km de toute route connue (« Aucune route connue à proximité de votre
    position »)
  - 429 TOO_MANY_REQUESTS : plus de 10 préparations en une minute
  - 503 SERVICE_UNAVAILABLE : calcul d'itinéraire indisponible (« Calcul d'itinéraire
    indisponible, réessayez »), ou consentement impossible à vérifier (service users
    indisponible et aucun consentement en cache depuis moins de 5 minutes)
- Temps de réponse visé : moins de 3 secondes.
- Envoi en double (bouton touché deux fois, nouvel essai après une coupure réseau) : si le
  compte a préparé depuis moins de 10 secondes un trajet vers la même destination, parti à
  moins de 30 m, et encore au statut `PREPARE`, ce trajet est renvoyé (201) au lieu d'en
  créer un second. Deux envois simultanés de la même demande reçoivent le même trajet. Le
  consentement est vérifié à chaque envoi.

### GET /api/carto/trajets/:id/synthese

- Accès : authentifié
- Entrée : paramètre `id` (entier) ; corps : aucun
- Sortie : 200 Synthese (celle calculée à la préparation, sans nouveau calcul)
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND

### POST /api/carto/trajets/:id/demarrer

- Accès : authentifié
- Entrée : paramètre `id` (entier) ; corps : aucun
- Sortie : 200 Trajet (statut `EN_COURS`, `dateDebut` renseignée, avec ses instructions)
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND,
  409 CONFLICT (le trajet n'est pas au statut `PREPARE`)
- Après cette réponse, le mobile ouvre le canal d'alertes (service d'alerte) et démarre le
  suivi GPS local.

### POST /api/carto/trajets/:id/recalcul

- Accès : authentifié
- Entrée : paramètre `id` (entier) ; corps `{ "position": { "lat": 3.9012, "lng": 11.4410 },
  "cap": 245 }`
  - `position` obligatoire : position actuelle, au Cameroun
  - `cap` obligatoire : entier de 0 à 359 ; transmis au calcul d'itinéraire pour ne pas
    proposer de demi-tour immédiat
- Sortie : 200 Trajet mis à jour : nouvelle `geometrie`, nouvelles `instructions`, nouvelles
  `distanceMetres` et `dureeEstimeeSecondes` (calculées depuis la position), `nbRecalculs`
  augmenté de 1. La `synthese` n'est pas recalculée.
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND (trajet inexistant, ou
  aucun itinéraire depuis cette position), 409 CONFLICT (le trajet n'est pas `EN_COURS`),
  429 TOO_MANY_REQUESTS (plus de 20 recalculs en une minute), 503 SERVICE_UNAVAILABLE
  (calcul d'itinéraire indisponible)
- Temps de réponse visé : moins de 2 secondes.
- Le mobile appelle cette route quand le conducteur s'écarte de plus de 50 m de l'itinéraire
  pendant plus de 5 secondes. Sans réseau, voir « Recalcul hors ligne » (section Hors connexion).

### PATCH /api/carto/trajets/:id

- Accès : authentifié
- Entrée : paramètre `id` (entier) ; corps `{ "statut": "TERMINE", "distanceParcourueMetres":
  238900 }`
  - `statut` obligatoire : `TERMINE` (arrivée à moins de 30 m de la destination) ou
    `ABANDONNE` (arrêt par le conducteur)
  - `distanceParcourueMetres` facultatif : entier positif ou nul
- Sortie : 200 Trajet (statut final, `dateFin` renseignée)
- Erreurs : 400 VALIDATION_ERROR (dont un statut autre que `TERMINE` ou `ABANDONNE`),
  401 UNAUTHENTICATED, 404 NOT_FOUND, 409 CONFLICT (le trajet n'est pas `EN_COURS`)

### Hors connexion (CU09)

Décision (lot E) : le paquet est **servi par le service lui-même**, avec reprise des
téléchargements interrompus (en-tête `Range`). Pas de stockage de fichiers externe à
configurer. La piste « URL signée vers un stockage » du cahier de conception reste possible
plus tard sans changer le contenu des paquets.

- Zones : les **10 régions** du Cameroun (`adamaoua`, `centre`, `est`, `extreme-nord`,
  `littoral`, `nord`, `nord-ouest`, `ouest`, `sud`, `sud-ouest`). Chacune est un rectangle
  englobant approximatif, un peu large : deux régions voisines se recouvrent.
- Contenu d'un paquet : les **lieux** recherchables de la zone, ses **points routiers** et ses
  **zones dangereuses**. Les deux derniers sont lus chez le Dev 1 et restent vides tant que
  ses tables n'existent pas. Pas de réseau routier pour l'instant (voir « Recalcul hors
  ligne » ci-dessous), pas de fond de carte (la bibliothèque de carte du mobile gère ses
  tuiles hors ligne).
- Versions : le service régénère les paquets 2 minutes après son démarrage, puis toutes les
  6 heures. Une nouvelle version (1, 2, 3…) n'est créée que si les données de la zone ont
  changé. Les 10 dernières versions sont gardées pour les différentiels. Le premier paquet
  d'une zone est généré à la première demande s'il n'existe pas encore.
- Tailles constatées (extrait OSM actuel, sans points du Dev 1) : de 16 ko (Nord-Ouest) à
  94 ko (Centre, environ 4 900 lieux) compressés. Un différentiel pèse quelques centaines
  d'octets.

#### GET /api/carto/zones-horsligne

- Accès : authentifié
- Sortie : `200 { "zones": [ZoneHorsLigne] }`, triées par nom

```json
{
  "id": 2,
  "code": "centre",
  "nom": "Centre",
  "bbox": { "ouest": 10.4, "sud": 3, "est": 13.2, "nord": 6.3 },
  "paquet": {
    "version": 3,
    "taille": 94200,
    "empreinte": "742231deb7fb…",
    "dateGeneration": "2026-12-31T06:00:00.000Z",
    "nombreLieux": 4933,
    "nombrePoints": 0,
    "nombreZones": 0
  }
}
```

  - `paquet` vaut `null` tant que le premier paquet de la zone n'est pas généré.
  - `taille` : octets du fichier compressé. `empreinte` : SHA-256 de ce fichier, égal à l'`ETag`
    du téléchargement. Le mobile compare `version` à la sienne pour savoir s'il doit mettre à
    jour.
- Erreurs : 401 UNAUTHENTICATED

#### GET /api/carto/zones-horsligne/:id/paquet

- Accès : authentifié
- Entrée : paramètre `id` (entier) ; `version` facultatif (entier ≥ 1) : version déjà installée
  sur le mobile.
  - Sans `version` : paquet complet de la dernière version.
  - Avec `version` : **différentiel** depuis cette version. Si elle n'est plus gardée (plus
    de 10 versions de retard) ou si le serveur ne la connaît pas, le service renvoie le
    paquet complet : le mobile regarde `type` (ou l'en-tête `X-Paquet-Type`) pour savoir quoi
    faire. Mobile déjà à jour : différentiel vide.
- Sortie : `200`, fichier **JSON compressé en gzip** (`Content-Type: application/gzip`), à
  décompresser par le mobile. En-têtes :
  - `ETag` (empreinte du fichier), `Accept-Ranges: bytes`, `Cache-Control: private, no-cache` ;
  - `Content-Disposition: attachment; filename="lightway-centre-v3.json.gz"` (différentiel :
    `lightway-centre-v1-v3.json.gz`) ;
  - `X-Paquet-Type` (`complet` ou `differentiel`) et `X-Paquet-Version` (version obtenue).
- Revalidation : `If-None-Match: <ETag>` → `304` sans corps si le fichier n'a pas changé.
- Reprise : `Range: bytes=debut-` (ou `debut-fin`, ou `-n`) → `206` avec `Content-Range`.
  Ajouter `If-Range: <ETag>` : si une nouvelle version est sortie entre-temps, le service
  renvoie le nouveau fichier en entier (`200`) au lieu d'un morceau qui ne correspondrait
  plus. Une seule plage par requête (plusieurs : fichier entier). Plage au-delà de la fin :
  `416` avec `Content-Range: bytes */<taille>`.
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND (zone inconnue),
  416 (plage impossible), 429 TOO_MANY_REQUESTS (plus de 30 téléchargements ou reprises en
  une minute), 503 SERVICE_UNAVAILABLE (base indisponible)

Paquet complet (décompressé) :

```json
{
  "format": 1,
  "type": "complet",
  "zone": { "id": 2, "code": "centre", "nom": "Centre", "bbox": { "ouest": 10.4, "sud": 3, "est": 13.2, "nord": 6.3 } },
  "version": 3,
  "dateGeneration": "2026-12-31T06:00:00.000Z",
  "lieux": [
    { "id": 521, "nom": "Hôpital de District d'Abong Mbang", "type": "HOPITAL",
      "position": { "lat": 3.9807, "lng": 13.190488 }, "adresse": "Abong-Mbang", "importance": 0 }
  ],
  "pointsRoutiers": [],
  "zonesDangereuses": []
}
```

- `format` : version du format. Le mobile refuse un format qu'il ne connaît pas.
- `lieux` : mêmes champs que `GET /lieux`, sans `distanceMetres`. `pointsRoutiers` : format
  « Point alertable » de `evenements-carto.md`. `zonesDangereuses` : même contenu que
  `GET /api/carto/zones` (à détailler avec cet endpoint).
- Chaque liste est triée par `id`.

Différentiel (décompressé) :

```json
{
  "format": 1,
  "type": "differentiel",
  "zone": { "id": 2, "code": "centre", "nom": "Centre", "bbox": { "ouest": 10.4, "sud": 3, "est": 13.2, "nord": 6.3 } },
  "depuisVersion": 1,
  "version": 3,
  "dateGeneration": "2026-12-31T06:00:00.000Z",
  "lieux": { "ajoutes": [Lieu], "supprimes": ["17", "42"] },
  "pointsRoutiers": { "ajoutes": [], "supprimes": [] },
  "zonesDangereuses": { "ajoutes": [], "supprimes": [] }
}
```

- Pour chaque liste, le mobile **remplace ou ajoute** chaque élément de `ajoutes`, identifié
  par son `id` : il est donné en entier, qu'il soit nouveau ou modifié. Il **retire** ensuite
  chaque `id` de `supprimes`. Les ids de `supprimes` sont des chaînes.
- Le mobile enregistre ensuite `version` comme version installée.

#### Recalcul hors ligne

Le paquet ne contient pas encore le réseau routier : sans réseau, le mobile garde l'itinéraire
déjà calculé (géométrie et instructions du trajet) et signale l'écart, sans proposer de nouvel
itinéraire. Un vrai recalcul local demande les tronçons de la zone (tables du Dev 1) dans un
format qui dépend de la bibliothèque de routage choisie par l'équipe mobile : ce sera
l'occasion d'une version 2 du format.

### Routes internes (M9)

Appelées par les autres services directement sur le service (port 3002), jamais via la
passerelle. Elles sont **hors du préfixe** `/api/carto`, sous `/api/internal`, un chemin que
la passerelle refuse toujours (404).

- Accès : en-tête `X-Service-Key` (clé partagée `INTERNAL_API_KEY`, même convention que le
  service users). Sans clé valide : `401 UNAUTHENTICATED`. Le jeton d'un usager ne suffit pas.
  Service sans `INTERNAL_API_KEY` configurée (possible hors production) : `403 FORBIDDEN`.
- Données : elles appartiennent au Dev 1 (points routiers, réseau, zones). Tant que ses
  tables n'existent pas, ces routes répondent au format ci-dessous, sans données (listes
  vides, tronçon `404`).

| Méthode | Chemin | Rôle |
|---|---|---|
| GET | `/api/internal/points-routiers?bbox=&depuis=` | Synchronisation du service d'alerte |
| GET | `/api/internal/troncons/:id` | Détail d'un tronçon |
| GET | `/api/internal/zones-dangereuses?bbox=` | Zones dangereuses d'un secteur |

#### GET /api/internal/points-routiers

- Entrée (paramètres facultatifs) :
  - `bbox` : `ouest,sud,est,nord`. Absent : tout le Cameroun.
  - `depuis` : date ISO 8601. Absent : points actifs seulement. Présent : points créés,
    modifiés ou désactivés depuis cette date, **désactivés compris** (statut inactif), pour
    que le service d'alerte les retire de son index.
- Sortie : `200 { "points": [Point alertable], "date": "2026-12-30T19:00:00.000Z" }`
  - Point alertable : format de `evenements-carto.md`.
  - `date` : heure du service, prise avant la lecture. Le service d'alerte la renvoie comme
    `depuis` à l'appel suivant : aucun changement n'est manqué entre deux appels.
- Erreurs : 400 VALIDATION_ERROR (`bbox` mal formé, `depuis` qui n'est pas une date,
  paramètre inconnu), 401 UNAUTHENTICATED

#### GET /api/internal/troncons/:id

- Entrée : paramètre `id` (entier positif)
- Sortie : `200 { "id": 7, "nom": "N3", "vitesseMaxKmh": 90, "geometrie": { "type":
  "LineString", "coordinates": [[11.5, 3.8], [11.6, 3.9]] } }` (`nom` et `vitesseMaxKmh`
  peuvent valoir `null`). Format indicatif, à compléter par le Dev 1 avec les colonnes du
  réseau.
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED, 404 NOT_FOUND

#### GET /api/internal/zones-dangereuses

- Entrée : `bbox` obligatoire (`ouest,sud,est,nord`)
- Sortie : `200 { "zones": [Zone dangereuse] }`, même contenu que `GET /api/carto/zones`
  (à détailler avec cet endpoint)
- Erreurs : 400 VALIDATION_ERROR, 401 UNAUTHENTICATED

Règle commune au paramètre `bbox` : 4 nombres décimaux séparés par des virgules,
longitudes de -180 à 180, latitudes de -90 à 90, `ouest < est` et `sud < nord`.

## Hors API métier

`GET /api/carto/health` → `200 { "status": "ok" }`. Via la passerelle, il exige un jeton comme toutes
les routes `/api/carto/*`. Directement sur le service (port 3002), `GET /health` répond la même chose
sans jeton (tests directs) ; `GET /api/health` est réservé à la sonde de santé de la passerelle.
Ces routes disent seulement que le processus répond, sans interroger aucune dépendance.

`GET /health/ready` (et `GET /api/carto/health/ready`, mêmes règles d'accès) : disponibilité
des dépendances, sondées en parallèle (2 secondes au plus chacune).

```json
{ "status": "degrade", "dependances": { "base": "ok", "redis": "indisponible", "osrm": "ok" } }
```

- `status` : `ok` (tout répond), `degrade` (Redis ou OSRM en panne : le service répond, sans
  cache ni événements sans Redis, sans préparation ni recalcul de trajet sans OSRM),
  `indisponible` (la base ne répond pas).
- Statut HTTP : 200 pour `ok` et `degrade`, 503 pour `indisponible`.
- Pour Render, la sonde de santé reste `GET /health` : un redémarrage ne réparerait pas une
  panne de la base ou d'OSRM. `GET /health/ready` sert au diagnostic.

## À valider avec le cahier d'analyse

Pistes proposées, **hors contrat** : elles ne sont pas implémentées. Une fois validées, elles
passent dans la section Back A ou Back B avec leur méthode, leur chemin et leur détail.

- Détail d'un point routier (clic sur un point de la carte)
- Désactivation d'une catégorie
- Désactivation d'une zone dangereuse
- Filtre des zones dangereuses par zone visible de la carte (bbox)
- Création et modification des zones hors ligne par un administrateur (les 10 régions sont
  fixées par une migration), regénération immédiate de leur paquet
- Réseau routier dans le paquet hors ligne, pour le recalcul local (voir « Recalcul hors ligne »)
- Détail d'un lieu
- Recherche inverse : adresse ou lieu correspondant à une position touchée sur la carte
- Trajet complet (géométrie et étapes), en plus de la synthèse
- Historique des trajets d'un utilisateur
- Renommage d'un favori
