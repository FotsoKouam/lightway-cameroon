-- Fusion de la table de travail import_osm.lieu_osm (chargée par osm2pgsql) dans « Lieu ».
-- - Ajoute les nouveaux lieux, met à jour ceux déjà connus (même idOsm) : aucun doublon.
-- - Les lieux disparus d'OSM ne sont pas supprimés (ils peuvent être en favori).
-- - importance = rang de la localité (3 ville, 2 petite ville, 1 village, 0 sinon).
-- - Adresse absente : nom de la ville (ou petite ville) la plus proche, à moins de 30 km.
\set ON_ERROR_STOP on

BEGIN;

WITH sources AS (
  SELECT
    o.osm_type || o.osm_id AS id_osm,
    o.nom,
    o.type_lieu,
    o.rang,
    o.geom,
    COALESCE(
      o.adresse,
      CASE WHEN o.type_lieu <> 'VILLE' THEN (
        SELECT v.nom
        FROM import_osm.lieu_osm v
        WHERE v.rang >= 2
          AND ST_DWithin(v.geom::geography, o.geom::geography, 30000)
        ORDER BY v.geom <-> o.geom
        LIMIT 1
      ) END
    ) AS adresse
  FROM import_osm.lieu_osm o
)
INSERT INTO public."Lieu" ("nom", "nomNormalise", "type", "position", "adresse", "importance", "source", "idOsm", "dateMaj")
SELECT nom, normaliser_texte(nom), type_lieu::"TypeLieu", geom, adresse, rang, 'OSM', id_osm, now()
FROM sources
ON CONFLICT ("idOsm") DO UPDATE SET
  "nom" = EXCLUDED."nom",
  "nomNormalise" = EXCLUDED."nomNormalise",
  "type" = EXCLUDED."type",
  "position" = EXCLUDED."position",
  "adresse" = EXCLUDED."adresse",
  "importance" = EXCLUDED."importance",
  "source" = 'OSM',
  "dateMaj" = now();

COMMIT;

-- Bilan affiché à la fin de l'import
SELECT "type", count(*) AS nombre FROM public."Lieu" GROUP BY "type" ORDER BY nombre DESC;
