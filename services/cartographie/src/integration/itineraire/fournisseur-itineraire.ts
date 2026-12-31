import { Coordonnees, LigneGeoJson } from '../../common/types/geo.types';

// Manœuvres de guidage, indépendantes du moteur utilisé (OSRM aujourd'hui).
// Mêmes valeurs que TypeManoeuvre dans docs/api-carto.md.
export type TypeManoeuvre =
  | 'DEPART'
  | 'TOUT_DROIT'
  | 'TOURNER_GAUCHE'
  | 'TOURNER_DROITE'
  | 'SERRER_GAUCHE'
  | 'SERRER_DROITE'
  | 'DEMI_TOUR'
  | 'ROND_POINT'
  | 'SORTIE_ROND_POINT'
  | 'PEAGE'
  | 'ARRIVEE';

export interface DemandeItineraire {
  depart: Coordonnees;
  arrivee: Coordonnees;
  // Direction actuelle du véhicule (0 à 359°), pour éviter un demi-tour immédiat
  capDepart?: number;
}

// Une étape renvoyée par le moteur : la manœuvre, puis le parcours jusqu'à la suivante
export interface EtapeItineraire {
  typeManoeuvre: TypeManoeuvre;
  position: Coordonnees;
  nomRoute: string | null;
  sortieRondPoint: number | null;
  distanceMetres: number;
  dureeSecondes: number;
}

export interface Itineraire {
  geometrie: LigneGeoJson;
  distanceMetres: number;
  dureeSecondes: number;
  etapes: EtapeItineraire[];
}

// Port « calcul d'itinéraire » (M9). Utilisé par les trajets (M5) et la navigation (M6).
// Erreurs possibles : ItineraireIntrouvable, ServiceExterieurIndisponible.
export abstract class FournisseurItineraire {
  abstract calculerItineraire(demande: DemandeItineraire): Promise<Itineraire>;
  // Sonde de disponibilité (GET /health/ready) : ne lève jamais d'erreur
  abstract estDisponible(): Promise<boolean>;
}
