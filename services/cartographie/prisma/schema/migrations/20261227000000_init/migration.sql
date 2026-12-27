-- Active PostGIS (types geometry/geography et fonctions ST_*).
-- IF NOT EXISTS : sans effet si l'extension est déjà active (ex. base Neon où PostGIS a été activé à la main).
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Table temporaire (voir prisma/schema/technique.prisma), retirée quand les vrais modèles arrivent
CREATE TABLE "ParametreService" (
    "cle" TEXT NOT NULL,
    "valeur" TEXT NOT NULL,
    "dateMaj" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ParametreService_pkey" PRIMARY KEY ("cle")
);
