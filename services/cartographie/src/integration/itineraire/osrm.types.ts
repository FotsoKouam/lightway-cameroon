// Sous-ensemble de la réponse de l'API OSRM « route » v1 utilisé par l'adaptateur.
// Référence : https://project-osrm.org/docs/v5.24.0/api/#route-service

export interface ManoeuvreOsrm {
  // depart, arrive, turn, new name, continue, merge, on ramp, off ramp, fork, end of road,
  // roundabout, rotary, roundabout turn, exit roundabout, exit rotary, notification…
  type: string;
  // uturn, sharp right, right, slight right, straight, slight left, left, sharp left
  modifier?: string;
  // Numéro de sortie d'un rond-point
  exit?: number;
  // [lng, lat]
  location: [number, number];
}

export interface EtapeOsrm {
  maneuver: ManoeuvreOsrm;
  name: string;
  ref?: string;
  distance: number;
  duration: number;
}

export interface ReponseRouteOsrm {
  // « Ok » si un trajet a été trouvé ; sinon NoRoute, NoSegment, InvalidQuery…
  code: string;
  message?: string;
  routes?: {
    distance: number;
    duration: number;
    geometry: { type: 'LineString'; coordinates: [number, number][] };
    legs: { steps: EtapeOsrm[] }[];
  }[];
  // Points réellement utilisés : « distance » = écart (m) entre la position demandée et la route
  waypoints?: { distance: number; location: [number, number] }[];
}
