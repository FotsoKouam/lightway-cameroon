import { Coordonnees } from './types/geo.types';

const RAYON_TERRE_METRES = 6_371_000;

// Rectangle couvrant le Cameroun (avec une petite marge), pour valider les positions reçues
export const BORNES_CAMEROUN = { latMin: 1.6, latMax: 13.1, lngMin: 8.4, lngMax: 16.2 } as const;

// Distance à vol d'oiseau entre deux positions GPS (formule de haversine), en mètres.
// Pour les calculs le long des routes, utiliser PostGIS (geography) dans les dépôts.
export function distanceMetres(a: Coordonnees, b: Coordonnees): number {
  const radians = (degres: number) => (degres * Math.PI) / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * RAYON_TERRE_METRES * Math.asin(Math.sqrt(h));
}
