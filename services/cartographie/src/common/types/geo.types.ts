// Types géographiques partagés. Coordonnées GPS en WGS84 (SRID 4326), en degrés décimaux.

export interface Coordonnees {
  lat: number;
  lng: number;
}

// Rectangle englobant (bbox) : ?bbox=ouest,sud,est,nord (même ordre que GeoJSON)
export interface Bbox {
  ouest: number;
  sud: number;
  est: number;
  nord: number;
}

// Ligne GeoJSON (ex. géométrie d'un trajet) : coordonnées en [lng, lat]
export interface LigneGeoJson {
  type: 'LineString';
  coordinates: [number, number][];
}
