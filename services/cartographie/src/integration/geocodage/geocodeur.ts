import { Coordonnees } from '../../common/types/geo.types';

export interface DemandeGeocodage {
  texte: string;
  // Position de l'utilisateur, pour privilégier les résultats proches
  proche?: Coordonnees;
  limite: number;
}

// Lieu trouvé par le géocodeur, avant enregistrement dans la table des lieux
export interface LieuGeocode {
  // Identifiant OSM (ex. « N123456 », « W789 ») : évite les doublons à l'enregistrement
  idOsm: string;
  nom: string;
  // Catégorie et type OSM bruts (ex. « amenity » / « fuel »), convertis en TypeLieu par M4
  categorieOsm: string;
  typeOsm: string;
  // Nature de l'adresse selon le géocodeur (ex. « city », « suburb », « road »), ou null
  typeAdresse: string | null;
  position: Coordonnees;
  adresse: string | null;
}

// Port « géocodage » (M9). Utilisé par la recherche de lieux (M4) en complément de la base.
// Erreur possible : ServiceExterieurIndisponible (la recherche renvoie alors les résultats locaux).
export abstract class Geocodeur {
  abstract rechercher(demande: DemandeGeocodage): Promise<LieuGeocode[]>;
}
