-- Extensions de la recherche de lieux (M4, Dev 2).
-- pg_trgm  : similarité par trigrammes, recherche tolérante aux fautes (« mvn » trouve « Mvan »).
-- unaccent : retrait des accents pour la normalisation des noms (« Ébolowa » → « ebolowa »).
-- IF NOT EXISTS : sans effet si l'extension est déjà active. Les deux sont disponibles sur Neon.

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "unaccent";
