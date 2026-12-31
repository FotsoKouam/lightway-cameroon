#!/bin/sh
# Import des lieux depuis l'extrait OSM du Cameroun (M4, Dev 2).
# Lancé par : docker compose --profile import-osm run --rm import-lieux
# Connexion PostgreSQL : variables PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE.
set -eu

EXTRAIT=/donnees/cameroon.osm.pbf
FILTRE=/travail/lieux.osm.pbf

if [ ! -f "$EXTRAIT" ]; then
  echo "Extrait OSM absent ($EXTRAIT) : lancer d'abord la préparation OSRM, qui le télécharge."
  exit 1
fi

if ! psql -v ON_ERROR_STOP=1 -qtAc 'SELECT 1 FROM public."Lieu" LIMIT 1' > /dev/null 2>&1; then
  echo 'Table « Lieu » absente : appliquer les migrations (npm run prisma:migrate:deploy).'
  exit 1
fi

echo "1/3 Filtrage de l'extrait (objets utiles seulement)"
osmium tags-filter "$EXTRAIT" \
  nw/amenity=fuel,hospital,clinic,fire_station \
  nw/emergency=ambulance_station \
  nw/tourism=hotel,motel,guest_house \
  nw/barrier=toll_booth \
  nw/highway=rest_area,services \
  nw/place=city,town,village,suburb,quarter,neighbourhood \
  --overwrite -o "$FILTRE"

echo "2/3 Chargement dans la table de travail import_osm.lieu_osm"
psql -v ON_ERROR_STOP=1 -qc 'CREATE SCHEMA IF NOT EXISTS import_osm'
osm2pgsql --create --output=flex --style /scripts/lieux.lua \
  --host "$PGHOST" --port "$PGPORT" --username "$PGUSER" --database "$PGDATABASE" \
  "$FILTRE"

echo "3/3 Fusion dans la table « Lieu »"
psql -v ON_ERROR_STOP=1 -f /scripts/fusion-lieux.sql

echo "Import des lieux terminé."
