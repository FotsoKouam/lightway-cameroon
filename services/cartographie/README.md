# Service cartographie et navigation

Service NestJS (port 3002) avec Prisma et PostgreSQL + PostGIS.

```bash
cp .env.example .env    # puis mettre vos propres valeurs (jamais commité)
npm install
npm run prisma:migrate:deploy
npm run start:dev       # GET http://localhost:3002/health → { "status": "ok" }
```

## Infrastructure locale (Docker)

`docker-compose.yml` lance en local tout ce dont le service a besoin (développement uniquement) :

| Service | Conteneur | Port | Rôle |
|---|---|---|---|
| `base` | `lightway-carto-db` | 5432 | PostgreSQL 16 + PostGIS 3.4 (base `lightway_carto`, utilisateur `lightway`, mot de passe `lightway_local`) |
| `redis` | `lightway-carto-redis` | 6379 | Cache et événements entre services |
| `osrm` | `lightway-carto-osrm` | 5000 | Calcul d'itinéraire sur l'extrait OSM du Cameroun |

Prérequis : Docker Desktop démarré, environ 3 Go de disque libre et 4 Go de mémoire pour Docker
(préparation du graphe OSRM).

```bash
# 1. Une fois (puis à chaque nouvel extrait OSM) : télécharger l'extrait du Cameroun (Geofabrik)
#    et préparer le graphe OSRM. Compter 10 à 30 minutes.
docker compose --profile osrm-preparation run --rm osrm-preparation

# 2. Démarrer la base, Redis et OSRM (ils redémarrent ensuite avec Docker Desktop)
docker compose up -d

# Vérifier
docker compose ps
curl "http://localhost:5000/route/v1/driving/11.5167,3.8667;9.7043,4.0511?overview=false"
```

Dans `.env` : `DATABASE_URL=postgresql://lightway:lightway_local@localhost:5432/lightway_carto`
(même valeur pour `DIRECT_URL`).

- **Données conservées** dans deux volumes Docker : `lightway-carto-data` (base) et
  `lightway-osrm-data` (extrait et graphe OSRM). `docker compose down` les garde ;
  `docker compose down -v` les efface.
- **Nouvel extrait OSM** : supprimer le volume OSRM (`docker volume rm lightway-osrm-data`,
  après `docker compose down`), relancer l'étape 1, puis `docker compose up -d`. Le réseau
  routier (Dev 1), les lieux (Dev 2) et OSRM doivent utiliser **le même extrait** : noter sa
  date (en-tête `Last-Modified` de l'URL Geofabrik).
- **Nominatim** : en développement, serveur public `https://nominatim.openstreetmap.org`.
  Règles d'usage : 1 requête par seconde au maximum, en-tête `User-Agent` identifiant
  l'application, pas d'autocomplétion ni de téléchargement massif. C'est pourquoi la recherche
  interroge d'abord la table des lieux, avec un cache, et n'appelle Nominatim qu'en complément.
- La base créée par Docker ne garde que l'extension `postgis`, comme Neon
  (`infra/postgis/20-retirer-extensions.sql`).

### Import des lieux (table `Lieu`, M4)

Les lieux recherchables (villes, quartiers, stations-service, hôpitaux, hôtels, péages, aires
de repos, postes de secours) viennent de l'extrait OSM, le même que celui d'OSRM.

```bash
# Prérequis : extrait téléchargé (étape 1 ci-dessus) et migrations appliquées
docker compose --profile import-osm run --rm import-lieux
```

1. `osmium` ne garde de l'extrait que les objets utiles (quelques secondes) ;
2. `osm2pgsql` les charge dans la table de travail `import_osm.lieu_osm` (schéma ignoré par
   Prisma) avec le style `infra/osm/lieux.lua` (correspondance étiquettes OSM → `TypeLieu`) ;
3. `infra/osm/fusion-lieux.sql` les fusionne dans `Lieu` : ajout ou mise à jour selon
   `idOsm`, jamais de doublon ; l'import peut être relancé sans risque.

Les lieux disparus d'OSM ne sont pas supprimés (ils peuvent être en favori). Nominatim complète
ensuite la recherche pour les lieux absents de la table.

**Sur Neon** : même procédure en pointant les variables `PG*` du service `import-lieux` vers la
base Neon (connexion directe), après `prisma migrate deploy`.

## Tests

| Commande | Ce qui est testé | Prérequis |
|---|---|---|
| `npm test` | Logique des services, gardes, adaptateurs (dépendances simulées) | aucun |
| `npm run test:e2e` | Routes HTTP complètes : validation, jetons, codes d'erreur (dépôts simulés) | aucun |
| `npm run test:integration` | SQL brut des dépôts, contraintes de la base, adaptateurs Redis, sur PostGIS et Redis réels | base et Redis de test |
| `npm run test:couverture` | Les trois suites, avec la couverture de code combinée et ses seuils | idem |

### Tests d'intégration

Ils utilisent une base **dédiée**, vidée à chaque test, et la base Redis n° 15 :

```bash
# Une fois, avec l'infrastructure locale démarrée
docker exec lightway-carto-db psql -U lightway -d postgres -c "CREATE DATABASE lightway_carto_test;"
```

Puis dans `.env` (voir `.env.example`) :

```
TEST_DATABASE_URL=postgresql://lightway:lightway_local@localhost:5432/lightway_carto_test
TEST_REDIS_URL=redis://localhost:6379/15
```

- Toutes les migrations sont appliquées à cette base avant les tests (`prisma migrate deploy`).
- Par sécurité, une base dont le nom ne finit pas par `_test`, ou la base Redis n° 0, est refusée.
- Rapport de couverture : `coverage/lcov-report/index.html` après `npm run test:couverture`.

### En CI

Le workflow `.github/workflows/cartographie-ci-cd.yml` démarre PostGIS 16 + 3.4 et Redis 7, puis :
1. lint ;
2. les trois suites avec les seuils de couverture (95 % des instructions, fonctions et lignes,
   85 % des branches) ;
3. une vérification que les migrations décrivent exactement le schéma Prisma (base de test
   migrée comparée au schéma : une migration oubliée fait échouer la CI) ;
4. le build.

## Règles pour travailler à plusieurs sur la base

Le schéma Prisma est découpé par domaine dans `prisma/schema/` :

| Dev 1 | Dev 2 |
|---|---|
| `reseau.prisma`, `categories.prisma`, `points.prisma`, `zones.prisma` | `lieux.prisma`, `favoris.prisma`, `trajets.prisma`, `horsligne.prisma` (lot E, passé du Dev 1) |

1. **Chaque dev ne modifie que ses fichiers `.prisma`.** `schema.prisma` (datasource, generator)
   ne change qu'après accord des deux. Une relation vers un modèle de l'autre dev se discute avant.
2. **Avant de créer une migration : `git pull` sur `main`**, puis `npm run prisma:migrate:dev -- --name <nom>`.
   Une seule migration par changement, jamais de modification d'une migration déjà sur `main`.
3. **Les requêtes spatiales passent par `$queryRaw`** (ou `$executeRaw` pour écrire), avec les
   fonctions PostGIS (`ST_DWithin`, `ST_Contains`…). Les colonnes géographiques sont déclarées
   `Unsupported("geometry(Point, 4326)")` (coordonnées GPS, SRID 4326). Les index spatiaux (GiST)
   s'ajoutent à la main dans la migration : `prisma migrate dev --create-only`, puis éditer le SQL.
4. **Migrations : Render ne les lance pas.** Quand ta PR contient une nouvelle migration,
   applique-la sur Neon depuis `services/cartographie` avec `npx prisma migrate deploy`
   **AVANT de merger**, puis vérifie avec `npx prisma migrate status`.

`ParametreService` (`technique.prisma`) est temporaire : Prisma exige au moins un modèle ; il sera
retiré quand les vrais modèles arrivent.

**Neon** : `DATABASE_URL` = URL « pooled » (application), `DIRECT_URL` = URL directe (migrations).
`prisma migrate dev` crée lui-même sa shadow database via `DIRECT_URL`, comme pour `services/users`.
