import { LigneGeoJson } from '../../common/types/geo.types';

// Ports vers les services des phases 2 et 3, utilisés par la synthèse préventive (M5).
// Ils renvoient null quand l'information n'est pas disponible (phase non réalisée, service
// absent ou en panne) : le bloc correspondant de la synthèse vaut alors null, sans erreur.

// Phase 2 : événements actifs signalés par la communauté le long de l'itinéraire
export interface EvenementsActifs {
  travaux: number;
  controlesSignales: number;
}

export abstract class ClientCommunautaire {
  abstract evenementsActifsLeLong(itineraire: LigneGeoJson): Promise<EvenementsActifs | null>;
}

// Phase 3 : zones accidentogènes et météo le long de l'itinéraire (moteur de prévention)
export interface InformationsPrevention {
  zonesAccidentogenes: number;
  meteo: string | null;
}

export abstract class ClientPrevention {
  abstract informationsLeLong(itineraire: LigneGeoJson): Promise<InformationsPrevention | null>;
}
