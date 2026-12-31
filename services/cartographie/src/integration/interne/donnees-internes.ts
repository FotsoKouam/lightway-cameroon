import { Bbox, LigneGeoJson } from '../../common/types/geo.types';
import { PointAlertable } from '../evenements/evenements.types';

// Tronçon du réseau routier, tel que le lit un autre service.
// Format indicatif : à compléter par le Dev 1 avec les colonnes réelles du réseau.
export interface TronconInterne {
  id: number;
  nom: string | null;
  // Vitesse maximale autorisée en km/h, null si inconnue
  vitesseMaxKmh: number | null;
  geometrie: LigneGeoJson;
}

// Zone dangereuse : même contenu que GET /api/carto/zones (Dev 1), géométrie en GeoJSON.
// Typée librement tant que cet endpoint n'est pas rédigé.
export type ZoneDangereuseInterne = Record<string, unknown>;

export interface FiltrePointsInternes {
  // Absent : tout le Cameroun
  bbox?: Bbox;
  // Absent : points actifs seulement. Présent : points créés, modifiés ou désactivés depuis
  // cette date, désactivés compris (le service d'alerte les retire de son index).
  depuis?: Date;
}

// Port « données lues par les autres services » (M9). Les routes internes ne font que
// valider la requête et renvoyer ce que donne ce port. Les données (points routiers,
// tronçons, zones dangereuses) appartiennent au Dev 1 : la vraie implémentation s'appuiera
// sur ses dépôts, une fois ses tables créées.
export abstract class DonneesInternes {
  abstract pointsAlertables(filtre: FiltrePointsInternes): Promise<PointAlertable[]>;
  // null si le tronçon n'existe pas
  abstract troncon(id: number): Promise<TronconInterne | null>;
  abstract zonesDangereuses(bbox: Bbox): Promise<ZoneDangereuseInterne[]>;
}
