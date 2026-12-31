import { TypeLieu } from '@prisma/client';
import { Coordonnees } from '../common/types/geo.types';

// Lieu tel qu'il est stocké et mis en cache (sans distance, qui dépend de l'utilisateur)
export interface Lieu {
  id: number;
  nom: string;
  type: TypeLieu;
  position: Coordonnees;
  adresse: string | null;
}

// Lieu renvoyé par l'API (objet « Lieu » du contrat docs/api-carto.md)
export interface LieuReponse extends Lieu {
  // Présent seulement si la requête fournit lat et lng
  distanceMetres?: number;
}

// Lieu trouvé par la recherche locale, avec sa pertinence (0 à 1)
export interface LieuTrouve extends Lieu {
  pertinence: number;
}
