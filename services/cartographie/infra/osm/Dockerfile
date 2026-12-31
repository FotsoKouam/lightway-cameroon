# Outils d'import de l'extrait OSM (développement local) : osmium (filtrage), osm2pgsql
# (chargement dans PostgreSQL) et psql (fusion SQL). Utilisé par le service « import-lieux »
# de docker-compose.yml.
FROM debian:bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends osm2pgsql osmium-tool postgresql-client ca-certificates \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /travail
