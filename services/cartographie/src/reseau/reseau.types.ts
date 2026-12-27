import { Coordonnees } from '../common/types/geo.types';

// Tronçon du réseau routier le plus proche d'une position (accrochage à la route)
export interface TronconProche {
  id: number;
  nom: string | null;
  // Projection de la position sur le tronçon
  pointProjete: Coordonnees;
  distanceMetres: number;
}
