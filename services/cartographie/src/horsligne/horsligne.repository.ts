import { Injectable } from '@nestjs/common';
import { TypeLieu } from '@prisma/client';
import { Bbox } from '../common/types/geo.types';
import { PrismaService } from '../db/prisma.service';
import { LieuHorsLigne, ZoneHorsLigneInfo } from './horsligne.types';

// Nombre de versions gardées par zone : un mobile plus en retard reçoit le paquet complet
export const VERSIONS_CONSERVEES = 10;

// Métadonnées d'une version, sans le contenu (qui peut peser plusieurs centaines de ko)
const METADONNEES = {
  version: true,
  taille: true,
  empreinte: true,
  empreinteDonnees: true,
  dateGeneration: true,
  nombreLieux: true,
  nombrePoints: true,
  nombreZones: true,
} as const;

export interface MetadonneesPaquet {
  version: number;
  taille: number;
  empreinte: string;
  empreinteDonnees: string;
  dateGeneration: Date;
  nombreLieux: number;
  nombrePoints: number;
  nombreZones: number;
}

export interface ZoneAvecPaquet extends ZoneHorsLigneInfo {
  paquet: MetadonneesPaquet | null;
}

export interface VersionPaquet {
  version: number;
  contenu: Buffer;
  empreinte: string;
}

export interface NouveauPaquet {
  zoneId: number;
  version: number;
  contenu: Buffer;
  empreinte: string;
  empreinteDonnees: string;
  nombreLieux: number;
  nombrePoints: number;
  nombreZones: number;
  dateGeneration: Date;
}

interface LigneZone {
  id: number;
  code: string;
  nom: string;
  ouest: number;
  sud: number;
  est: number;
  nord: number;
}

interface LigneLieu {
  id: number;
  nom: string;
  type: TypeLieu;
  adresse: string | null;
  importance: number;
  lat: number;
  lng: number;
}

const versZone = ({ id, code, nom, ouest, sud, est, nord }: LigneZone): ZoneHorsLigneInfo => ({
  id,
  code,
  nom,
  bbox: { ouest, sud, est, nord },
});

// 6 décimales ≈ 11 cm, comme GET /lieux
const arrondir = (valeur: number) => Math.round(Number(valeur) * 1e6) / 1e6;

@Injectable()
export class HorsligneRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listerZones(): Promise<ZoneAvecPaquet[]> {
    const zones = await this.prisma.zoneHorsLigne.findMany({
      orderBy: { nom: 'asc' },
      include: {
        paquets: { orderBy: { version: 'desc' }, take: 1, select: METADONNEES },
      },
    });
    return zones.map(({ paquets, ...zone }) => ({
      ...versZone(zone),
      paquet: paquets[0] ?? null,
    }));
  }

  async trouverZone(id: number): Promise<ZoneHorsLigneInfo | null> {
    const zone = await this.prisma.zoneHorsLigne.findUnique({ where: { id } });
    return zone ? versZone(zone) : null;
  }

  async derniereVersion(zoneId: number): Promise<MetadonneesPaquet | null> {
    return this.prisma.paquetHorsLigne.findFirst({
      where: { zoneId },
      orderBy: { version: 'desc' },
      select: METADONNEES,
    });
  }

  // null : version inconnue ou déjà supprimée
  async lireVersion(zoneId: number, version: number): Promise<VersionPaquet | null> {
    const paquet = await this.prisma.paquetHorsLigne.findUnique({
      where: { zoneId_version: { zoneId, version } },
      select: { version: true, contenu: true, empreinte: true },
    });
    return paquet ? { ...paquet, contenu: Buffer.from(paquet.contenu) } : null;
  }

  // Enregistre une version et supprime celles qui sortent de la fenêtre de conservation.
  // Lève l'erreur P2002 si une autre instance a déjà créé cette version.
  async enregistrer(paquet: NouveauPaquet): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.paquetHorsLigne.create({
        data: { ...paquet, taille: paquet.contenu.length },
      }),
      this.prisma.paquetHorsLigne.deleteMany({
        where: {
          zoneId: paquet.zoneId,
          version: { lte: paquet.version - VERSIONS_CONSERVEES },
        },
      }),
    ]);
  }

  // Lieux de l'emprise, par id croissant (le pré-filtre && utilise l'index GiST)
  async lieuxDansEmprise(bbox: Bbox): Promise<LieuHorsLigne[]> {
    const lignes = await this.prisma.$queryRaw<LigneLieu[]>`
      SELECT id, nom, type, adresse, importance, ST_Y(position) AS lat, ST_X(position) AS lng
      FROM "Lieu"
      WHERE position && ST_MakeEnvelope(${bbox.ouest}, ${bbox.sud}, ${bbox.est}, ${bbox.nord}, 4326)
      ORDER BY id`;
    return lignes.map((ligne) => ({
      id: ligne.id,
      nom: ligne.nom,
      type: ligne.type,
      position: { lat: arrondir(ligne.lat), lng: arrondir(ligne.lng) },
      adresse: ligne.adresse,
      importance: Number(ligne.importance),
    }));
  }
}
