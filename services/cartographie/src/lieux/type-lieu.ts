import { TypeLieu } from '@prisma/client';
import { LieuGeocode } from '../integration/geocodage/geocodeur';

// Conversion d'un lieu Nominatim en TypeLieu.
// Mêmes règles que l'import OSM (infra/osm/lieux.lua), plus RUE et ENTREPRISE que l'import
// ne charge pas. La nature de l'adresse (« city », « road »…) passe avant les étiquettes OSM.

const PAR_TYPE_ADRESSE: Record<string, TypeLieu> = {
  city: TypeLieu.VILLE,
  town: TypeLieu.VILLE,
  village: TypeLieu.VILLE,
  municipality: TypeLieu.VILLE,
  suburb: TypeLieu.QUARTIER,
  quarter: TypeLieu.QUARTIER,
  neighbourhood: TypeLieu.QUARTIER,
  city_district: TypeLieu.QUARTIER,
  road: TypeLieu.RUE,
};

// Clé « catégorie/type » OSM
const PAR_ETIQUETTE: Record<string, TypeLieu> = {
  'amenity/fuel': TypeLieu.STATION_SERVICE,
  'amenity/hospital': TypeLieu.HOPITAL,
  'amenity/clinic': TypeLieu.HOPITAL,
  'amenity/fire_station': TypeLieu.POSTE_SECOURS,
  'emergency/ambulance_station': TypeLieu.POSTE_SECOURS,
  'tourism/hotel': TypeLieu.HOTEL,
  'tourism/motel': TypeLieu.HOTEL,
  'tourism/guest_house': TypeLieu.HOTEL,
  'barrier/toll_booth': TypeLieu.PEAGE,
  'highway/rest_area': TypeLieu.AIRE_REPOS,
  'highway/services': TypeLieu.AIRE_REPOS,
  'place/city': TypeLieu.VILLE,
  'place/town': TypeLieu.VILLE,
  'place/village': TypeLieu.VILLE,
  'place/suburb': TypeLieu.QUARTIER,
  'place/quarter': TypeLieu.QUARTIER,
  'place/neighbourhood': TypeLieu.QUARTIER,
};

// Catégories OSM des commerces, bureaux et ateliers
const CATEGORIES_ENTREPRISE = ['shop', 'office', 'craft'];

// Importance d'une localité trouvée par Nominatim : mêmes valeurs que l'import OSM
// (infra/osm/lieux.lua : city 3, town 2, village 1, autres lieux 0)
const IMPORTANCE_PAR_TYPE_ADRESSE: Record<string, number> = { city: 3, town: 2, village: 1, municipality: 2 };

export function importanceDepuisGeocodage(lieu: Pick<LieuGeocode, 'typeAdresse'>): number {
  return (lieu.typeAdresse && IMPORTANCE_PAR_TYPE_ADRESSE[lieu.typeAdresse]) || 0;
}

export function typeLieuDepuisGeocodage(lieu: Pick<LieuGeocode, 'categorieOsm' | 'typeOsm' | 'typeAdresse'>): TypeLieu {
  const parEtiquette = PAR_ETIQUETTE[`${lieu.categorieOsm}/${lieu.typeOsm}`];
  // Un hôpital ou une station a une adresse de type « amenity » : l'étiquette suffit
  if (parEtiquette) return parEtiquette;
  const parAdresse = lieu.typeAdresse ? PAR_TYPE_ADRESSE[lieu.typeAdresse] : undefined;
  if (parAdresse) return parAdresse;
  if (lieu.categorieOsm === 'highway') return TypeLieu.RUE;
  if (CATEGORIES_ENTREPRISE.includes(lieu.categorieOsm)) return TypeLieu.ENTREPRISE;
  return TypeLieu.AUTRE;
}
