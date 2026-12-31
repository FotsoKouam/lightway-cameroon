-- Lieux recherchables (M4, Dev 2).

-- Normalisation des textes pour la recherche : sans accents, minuscules, espaces réduits.
-- « Hôpital  Général d'Ébolowa » → « hopital general d'ebolowa ».
-- Utilisée À LA FOIS pour remplir Lieu.nomNormalise (import, Nominatim) et pour normaliser le
-- texte recherché : les deux côtés sont donc toujours normalisés de la même façon.
-- IMMUTABLE grâce à la forme à deux arguments de unaccent (dictionnaire explicite).
-- Prisma ne gère pas les fonctions : elle n'apparaît pas dans le schéma et ne crée pas de dérive.
CREATE OR REPLACE FUNCTION normaliser_texte(texte text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
AS $$
  SELECT lower(regexp_replace(trim(public.unaccent('public.unaccent'::regdictionary, texte)), '\s+', ' ', 'g'))
$$;

-- CreateEnum
CREATE TYPE "TypeLieu" AS ENUM ('VILLE', 'QUARTIER', 'RUE', 'ENTREPRISE', 'STATION_SERVICE', 'HOTEL', 'HOPITAL', 'POSTE_SECOURS', 'PEAGE', 'AIRE_REPOS', 'AUTRE');

-- CreateEnum
CREATE TYPE "SourceLieu" AS ENUM ('OSM', 'NOMINATIM');

-- CreateTable
CREATE TABLE "Lieu" (
    "id" SERIAL NOT NULL,
    "nom" TEXT NOT NULL,
    "nomNormalise" TEXT NOT NULL,
    "type" "TypeLieu" NOT NULL,
    "position" geometry(Point, 4326) NOT NULL,
    "adresse" TEXT,
    "source" "SourceLieu" NOT NULL,
    "idOsm" TEXT NOT NULL,
    "dateCreation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dateMaj" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lieu_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lieu_idOsm_key" ON "Lieu"("idOsm");

-- CreateIndex
CREATE INDEX "Lieu_nomNormalise_trgm_idx" ON "Lieu" USING GIN ("nomNormalise" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Lieu_position_gist_idx" ON "Lieu" USING GIST ("position");

-- CreateIndex
CREATE INDEX "Lieu_type_idx" ON "Lieu"("type");
