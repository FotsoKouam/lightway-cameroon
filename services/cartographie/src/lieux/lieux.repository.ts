import { Injectable } from '@nestjs/common';
import { Prisma, TypeLieu } from '@prisma/client';
import { Coordonnees, LigneGeoJson } from '../common/types/geo.types';
import { PrismaService } from '../db/prisma.service';
import { Lieu, LieuTrouve } from './lieux.types';

// Seuil de ressemblance d'un mot (pg_trgm.word_similarity_threshold, 0.6 par défaut).
// À 0.5, une lettre oubliée sur un mot court passe encore (« mvn » trouve « Mvan »),
// et l'index GIN reste utilisé. Le tri par pertinence puis par distance écarte le bruit.
export const SEUIL_RESSEMBLANCE = 0.5;

// Distances de la synthèse préventive (docs/api-carto.md, objet Synthese)
export const DISTANCE_SERVICES_METRES = 2000;
export const DISTANCE_PEAGE_METRES = 30;
// Marge du pré-filtre en degrés : 0,02° ≥ 2 km partout au Cameroun (1° ≈ 110 km)
const DEGRES_MARGE_SERVICES = 0.02;
// Taille des morceaux d'itinéraire pour les requêtes « le long de » (voir compterLeLong)
const SOMMETS_PAR_MORCEAU = 32;

// Nombre de lieux utiles le long d'un itinéraire
export interface LieuxLeLong {
  stationsService: number;
  airesRepos: number;
  hopitaux: number;
  hotels: number;
  peages: number;
}

// Lieu à enregistrer après un géocodage (Nominatim)
export interface NouveauLieu {
  idOsm: string;
  nom: string;
  type: TypeLieu;
  position: Coordonnees;
  adresse: string | null;
  // 3 ville, 2 petite ville, 1 village, 0 sinon
  importance: number;
}

interface LigneLieu {
  id: number;
  nom: string;
  type: TypeLieu;
  adresse: string | null;
  lat: number;
  lng: number;
  pertinence: number;
}

// 6 décimales ≈ 11 cm : bien assez pour un lieu, et des réponses plus légères
const arrondirCoordonnee = (valeur: number) => Math.round(Number(valeur) * 1e6) / 1e6;

function versLieu(ligne: LigneLieu): LieuTrouve {
  return {
    id: ligne.id,
    nom: ligne.nom,
    type: ligne.type,
    position: { lat: arrondirCoordonnee(ligne.lat), lng: arrondirCoordonnee(ligne.lng) },
    adresse: ligne.adresse,
    pertinence: Number(ligne.pertinence),
  };
}

// Accès à la table « Lieu » (M4). La colonne position est un type PostGIS : tout passe
// par du SQL brut. Le texte est normalisé par normaliser_texte() (minuscules, sans accents,
// espaces réduits), la fonction utilisée à l'import OSM pour remplir « nomNormalise ».
@Injectable()
export class LieuxRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Recherche tolérante aux fautes (trigrammes, opérateur <% de pg_trgm).
  // Tri : ressemblance du mot cherché, puis du nom entier (arrondie au dixième, pour que la
  // suite départage deux noms presque aussi proches), puis importance de la localité (la
  // ville avant les villages homonymes), puis distance si « proche » est donné.
  async rechercher(texte: string, limite: number, proche?: Coordonnees): Promise<LieuTrouve[]> {
    const recherche = Prisma.sql`normaliser_texte(${texte})`;
    const triDistance = proche
      ? Prisma.sql`ST_Distance(position::geography, ST_SetSRID(ST_MakePoint(${proche.lng}, ${proche.lat}), 4326)::geography),`
      : Prisma.empty;

    // SET LOCAL ne vaut que pour la transaction : les autres requêtes gardent le seuil par défaut
    const [, lignes] = await this.prisma.$transaction([
      this.prisma.$executeRawUnsafe(`SET LOCAL pg_trgm.word_similarity_threshold = ${SEUIL_RESSEMBLANCE}`),
      this.prisma.$queryRaw<LigneLieu[]>`
        SELECT id, nom, type::text AS type, adresse,
               ST_Y(position) AS lat, ST_X(position) AS lng,
               word_similarity(${recherche}, "nomNormalise") AS pertinence
        FROM "Lieu"
        WHERE ${recherche} <% "nomNormalise"
        ORDER BY pertinence DESC, round(similarity(${recherche}, "nomNormalise")::numeric, 1) DESC,
                 importance DESC, ${triDistance} id
        LIMIT ${limite}`,
    ]);
    return lignes.map(versLieu);
  }

  // Lieux par identifiant (favoris, destination d'un trajet), dans un ordre quelconque.
  // Les identifiants inconnus sont simplement absents du résultat.
  async trouverParIds(ids: number[]): Promise<Lieu[]> {
    if (ids.length === 0) return [];
    const lignes = await this.prisma.$queryRaw<Omit<LigneLieu, 'pertinence'>[]>`
      SELECT id, nom, type::text AS type, adresse, ST_Y(position) AS lat, ST_X(position) AS lng
      FROM "Lieu"
      WHERE id = ANY(${ids}::int[])`;
    return lignes.map((ligne) => {
      const { id, nom, type, position, adresse } = versLieu({ ...ligne, pertinence: 0 });
      return { id, nom, type, position, adresse };
    });
  }

  async trouverParId(id: number): Promise<Lieu | null> {
    const [lieu] = await this.trouverParIds([id]);
    return lieu ?? null;
  }

  // Lieux utiles le long d'un itinéraire (synthèse préventive, M5) :
  // stations, aires de repos, hôpitaux et hôtels à moins de 2 km, péages à moins de 30 m
  // (les postes de péage OSM sont sur la chaussée).
  // L'itinéraire est découpé en morceaux de 32 sommets : chaque morceau a un petit rectangle,
  // que l'index GiST exploite (&&) ; la distance exacte en mètres n'est calculée que pour les
  // lieux de ce rectangle. Sur Douala → Garoua (1 343 km, 24 000 sommets) : 0,2 s au lieu de
  // 10 s avec le rectangle de l'itinéraire entier. Un lieu proche de deux morceaux n'est
  // compté qu'une fois (DISTINCT).
  async compterLeLong(ligne: LigneGeoJson): Promise<LieuxLeLong> {
    const [comptes] = await this.prisma.$queryRaw<Record<keyof LieuxLeLong, bigint>[]>`
      WITH morceaux AS (
        SELECT ST_Subdivide(ST_SetSRID(ST_GeomFromGeoJSON(${JSON.stringify(ligne)}), 4326), ${SOMMETS_PAR_MORCEAU}::int) AS geom
      ), proches AS (
        SELECT DISTINCT l.id, l.type
        FROM "Lieu" l
        JOIN morceaux m ON l.position && ST_Expand(m.geom, ${DEGRES_MARGE_SERVICES})
        WHERE l.type IN ('STATION_SERVICE', 'AIRE_REPOS', 'HOPITAL', 'HOTEL', 'PEAGE')
          AND ST_DWithin(
                l.position::geography, m.geom::geography,
                CASE WHEN l.type = 'PEAGE' THEN ${DISTANCE_PEAGE_METRES} ELSE ${DISTANCE_SERVICES_METRES} END)
      )
      SELECT
        count(*) FILTER (WHERE type = 'STATION_SERVICE') AS "stationsService",
        count(*) FILTER (WHERE type = 'AIRE_REPOS') AS "airesRepos",
        count(*) FILTER (WHERE type = 'HOPITAL') AS "hopitaux",
        count(*) FILTER (WHERE type = 'HOTEL') AS "hotels",
        count(*) FILTER (WHERE type = 'PEAGE') AS "peages"
      FROM proches`;
    return {
      stationsService: Number(comptes.stationsService),
      airesRepos: Number(comptes.airesRepos),
      hopitaux: Number(comptes.hopitaux),
      hotels: Number(comptes.hotels),
      peages: Number(comptes.peages),
    };
  }

  // Enregistre des lieux trouvés par Nominatim (sans doublon : un lieu déjà connu par son
  // identifiant OSM est gardé tel quel) et les renvoie dans l'ordre reçu, avec leur id.
  // « texte » sert à calculer leur pertinence comme pour la recherche locale.
  async enregistrerGeocodes(lieux: NouveauLieu[], texte: string): Promise<LieuTrouve[]> {
    if (lieux.length === 0) return [];
    const valeurs = lieux.map(
      (lieu) => Prisma.sql`(
        ${lieu.nom}, normaliser_texte(${lieu.nom}), ${lieu.type}::"TypeLieu",
        ST_SetSRID(ST_MakePoint(${lieu.position.lng}, ${lieu.position.lat}), 4326),
        ${lieu.adresse}, ${lieu.importance}, 'NOMINATIM'::"SourceLieu", ${lieu.idOsm}
      )`,
    );
    await this.prisma.$executeRaw`
      INSERT INTO "Lieu" (nom, "nomNormalise", type, position, adresse, importance, source, "idOsm")
      VALUES ${Prisma.join(valeurs)}
      ON CONFLICT ("idOsm") DO NOTHING`;

    const ids = lieux.map((lieu) => lieu.idOsm);
    const lignes = await this.prisma.$queryRaw<LigneLieu[]>`
      SELECT id, nom, type::text AS type, adresse,
             ST_Y(position) AS lat, ST_X(position) AS lng,
             word_similarity(normaliser_texte(${texte}), "nomNormalise") AS pertinence
      FROM "Lieu"
      WHERE "idOsm" = ANY(${ids}::text[])
      ORDER BY array_position(${ids}::text[], "idOsm")`;
    return lignes.map(versLieu);
  }
}
