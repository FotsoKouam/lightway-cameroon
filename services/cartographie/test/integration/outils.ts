import { TypeLieu } from '@prisma/client';
import { PrismaService } from '../../src/db/prisma.service';

// Outils communs aux tests d'intégration (base PostGIS réelle, voir jest-integration.json)

export async function ouvrirBase(): Promise<PrismaService> {
  const prisma = new PrismaService();
  await prisma.$connect();
  return prisma;
}

// Vide les tables du service et remet les compteurs d'identifiants à 1
export async function viderTables(prisma: PrismaService): Promise<void> {
  await prisma.$executeRawUnsafe('TRUNCATE "Favori", "Trajet", "Lieu" RESTART IDENTITY CASCADE');
}

export interface LieuDeTest {
  nom: string;
  type?: TypeLieu;
  lat: number;
  lng: number;
  importance?: number;
  adresse?: string | null;
}

let compteurOsm = 0;

// Insère un lieu comme le ferait l'import OSM (nom normalisé par la fonction de la base)
// et renvoie son identifiant
export async function creerLieu(prisma: PrismaService, lieu: LieuDeTest): Promise<number> {
  compteurOsm += 1;
  const [{ id }] = await prisma.$queryRaw<{ id: number }[]>`
    INSERT INTO "Lieu" (nom, "nomNormalise", type, position, adresse, importance, source, "idOsm")
    VALUES (
      ${lieu.nom}, normaliser_texte(${lieu.nom}), ${lieu.type ?? 'AUTRE'}::"TypeLieu",
      ST_SetSRID(ST_MakePoint(${lieu.lng}, ${lieu.lat}), 4326),
      ${lieu.adresse ?? null}, ${lieu.importance ?? 0}, 'OSM'::"SourceLieu", ${`N${900000 + compteurOsm}`}
    )
    RETURNING id`;
  return id;
}

// Décale une position vers l'est d'environ « metres » (à l'équateur, 1° ≈ 111,32 km ;
// au Cameroun, entre 2° et 13° de latitude, l'écart reste sous 3 %)
export const versLEst = (lng: number, lat: number, metres: number): number =>
  lng + metres / (111_320 * Math.cos((lat * Math.PI) / 180));

// Décale une position vers le nord d'environ « metres »
export const versLeNord = (lat: number, metres: number): number => lat + metres / 110_574;
