-- L'image postgis/postgis installe d'office, en plus de postgis, le géocodeur TIGER (données
-- américaines), la topologie et fuzzystrmatch. Ils sont absents de Neon et de schema.prisma :
-- les laisser ferait diverger la base locale, et « prisma migrate dev » pourrait générer une
-- migration qui les supprime. On ne garde que postgis, comme sur Neon.
DROP EXTENSION IF EXISTS postgis_tiger_geocoder CASCADE;
DROP EXTENSION IF EXISTS postgis_topology CASCADE;
DROP EXTENSION IF EXISTS fuzzystrmatch CASCADE;
DROP SCHEMA IF EXISTS tiger CASCADE;
DROP SCHEMA IF EXISTS tiger_data CASCADE;
DROP SCHEMA IF EXISTS topology CASCADE;
