import { StatutTrajet } from '@prisma/client';
import { Coordonnees, LigneGeoJson } from '../common/types/geo.types';
import { TypeManoeuvre } from '../integration/itineraire/fournisseur-itineraire';
import { Lieu } from '../lieux/lieux.types';

// Objets du contrat docs/api-carto.md (section « Objets communs »).

// Une manœuvre de guidage, rédigée en français et en anglais
export interface Instruction {
  ordre: number;
  type: TypeManoeuvre;
  texteFr: string;
  texteEn: string;
  nomRoute: string | null;
  position: Coordonnees;
  sortieRondPoint: number | null;
  // Parcours après cette manœuvre, jusqu'à la suivante (0 pour ARRIVEE)
  distanceMetres: number;
  dureeSecondes: number;
}

// Résumé préventif du trajet. null = information non disponible (phase non réalisée ou
// service momentanément indisponible) ; la partie statique est toujours remplie.
export interface Synthese {
  distanceMetres: number;
  dureeEstimeeSecondes: number;
  peages: number;
  zonesDangereuses: number;
  pointsRoutiers: {
    total: number;
    parFamille: { famille: string; nombre: number }[];
  };
  lieux: { stationsService: number; airesRepos: number; hopitaux: number; hotels: number };
  travaux: number | null;
  controlesSignales: number | null;
  zonesAccidentogenes: number | null;
  meteo: unknown | null;
  // ISO 8601 UTC
  dateCalcul: string;
}

// Trajet tel que renvoyé par l'API
export interface TrajetReponse {
  id: number;
  statut: StatutTrajet;
  depart: Coordonnees;
  destination: Lieu;
  distanceMetres: number;
  dureeEstimeeSecondes: number;
  // Tracé simplifié pour l'affichage
  geometrie: LigneGeoJson;
  instructions: Instruction[];
  synthese: Synthese | null;
  nbRecalculs: number;
  distanceParcourueMetres: number | null;
  dateCreation: Date;
  dateDebut: Date | null;
  dateFin: Date | null;
}

// Trajet lu en base (le lieu de destination est joint par le service)
export type TrajetEnregistre = Omit<TrajetReponse, 'destination'> & {
  compteId: number;
  lieuDestinationId: number;
};

// Données d'un nouveau trajet (statut PREPARE)
export interface NouveauTrajet {
  compteId: number;
  depart: Coordonnees;
  capDepart: number | null;
  lieuDestinationId: number;
  geometrie: LigneGeoJson;
  distanceMetres: number;
  dureeEstimeeSecondes: number;
  instructions: Instruction[];
  synthese: Synthese | null;
}

// Nouvel itinéraire après un recalcul
export interface NouvelItineraire {
  geometrie: LigneGeoJson;
  distanceMetres: number;
  dureeEstimeeSecondes: number;
  instructions: Instruction[];
}
