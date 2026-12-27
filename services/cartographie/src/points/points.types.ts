import { Coordonnees } from '../common/types/geo.types';

// Point routier renvoyé par les requêtes spatiales
export interface PointRoutier {
  id: number;
  nom: string;
  categorieId: number;
  position: Coordonnees;
  // Renseignée par les recherches autour d'une position ou le long d'un trajet
  distanceMetres?: number;
}
