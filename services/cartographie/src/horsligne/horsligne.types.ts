import { TypeLieu } from '@prisma/client';
import { Bbox } from '../common/types/geo.types';
import { PointAlertable } from '../integration/evenements/evenements.types';
import { ZoneDangereuseInterne } from '../integration/interne/donnees-internes';

// Version du format des paquets : le mobile refuse un paquet d'un format qu'il ne connaît pas
export const FORMAT_PAQUET = 1;

export interface ZoneHorsLigneInfo {
  id: number;
  code: string;
  nom: string;
  bbox: Bbox;
}

// Lieu recherchable hors ligne (mêmes champs que GET /lieux, sans distance)
export interface LieuHorsLigne {
  id: number;
  nom: string;
  type: TypeLieu;
  position: { lat: number; lng: number };
  adresse: string | null;
  importance: number;
}

// Données d'une zone : ce qui change d'une version à l'autre
export interface DonneesPaquet {
  lieux: LieuHorsLigne[];
  pointsRoutiers: PointAlertable[];
  zonesDangereuses: ZoneDangereuseInterne[];
}

// Document du paquet complet (avant compression)
export interface PaquetComplet extends DonneesPaquet {
  format: typeof FORMAT_PAQUET;
  type: 'complet';
  zone: ZoneHorsLigneInfo;
  version: number;
  dateGeneration: string;
}

// Changements d'une collection : éléments ajoutés ou modifiés (en entier), ids supprimés
export interface ChangementsCollection<T> {
  ajoutes: T[];
  supprimes: string[];
}

// Document du différentiel entre deux versions (avant compression)
export interface PaquetDifferentiel {
  format: typeof FORMAT_PAQUET;
  type: 'differentiel';
  zone: ZoneHorsLigneInfo;
  depuisVersion: number;
  version: number;
  dateGeneration: string;
  lieux: ChangementsCollection<LieuHorsLigne>;
  pointsRoutiers: ChangementsCollection<PointAlertable>;
  zonesDangereuses: ChangementsCollection<ZoneDangereuseInterne>;
}

// Élément de GET /zones-horsligne
export interface ZoneHorsLigneReponse extends ZoneHorsLigneInfo {
  // null tant que le premier paquet de la zone n'est pas généré
  paquet: {
    version: number;
    taille: number;
    empreinte: string;
    dateGeneration: string;
    nombreLieux: number;
    nombrePoints: number;
    nombreZones: number;
  } | null;
}

// Fichier prêt à servir (paquet complet ou différentiel)
export interface FichierPaquet {
  octets: Buffer;
  empreinte: string;
  nomFichier: string;
  type: 'complet' | 'differentiel';
  version: number;
}
