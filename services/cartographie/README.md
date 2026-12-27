# Service cartographie et navigation

Service NestJS (port 3002) avec Prisma et PostgreSQL + PostGIS.

```bash
cp .env.example .env    # puis mettre vos propres valeurs (jamais commité)
npm install
npm run prisma:migrate:deploy
npm run start:dev       # GET http://localhost:3002/health → { "status": "ok" }
```

## Règles pour travailler à plusieurs sur la base

Le schéma Prisma est découpé par domaine dans `prisma/schema/` :

| Dev 1 | Dev 2 |
|---|---|
| `reseau.prisma`, `categories.prisma`, `points.prisma`, `zones.prisma`, `horsligne.prisma` | `lieux.prisma`, `favoris.prisma`, `trajets.prisma` |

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
