import { Lieu } from '../lieux/lieux.types';

// Objet « Favori » du contrat (docs/api-carto.md)
export interface FavoriReponse {
  id: number;
  nom: string;
  lieu: Lieu;
  // ISO 8601 UTC une fois sérialisé en JSON
  dateCreation: Date;
}
