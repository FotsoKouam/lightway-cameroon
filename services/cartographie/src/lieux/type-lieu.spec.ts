import { TypeLieu } from '@prisma/client';
import { importanceDepuisGeocodage, typeLieuDepuisGeocodage } from './type-lieu';

describe('importanceDepuisGeocodage', () => {
  it('reprend les rangs de l’import OSM (ville 3, petite ville 2, village 1, sinon 0)', () => {
    expect(importanceDepuisGeocodage({ typeAdresse: 'city' })).toBe(3);
    expect(importanceDepuisGeocodage({ typeAdresse: 'town' })).toBe(2);
    expect(importanceDepuisGeocodage({ typeAdresse: 'village' })).toBe(1);
    expect(importanceDepuisGeocodage({ typeAdresse: 'amenity' })).toBe(0);
    expect(importanceDepuisGeocodage({ typeAdresse: null })).toBe(0);
  });
});

const lieu = (categorieOsm: string, typeOsm: string, typeAdresse: string | null = null) => ({ categorieOsm, typeOsm, typeAdresse });

describe('typeLieuDepuisGeocodage', () => {
  it.each([
    [lieu('amenity', 'fuel', 'amenity'), TypeLieu.STATION_SERVICE],
    [lieu('amenity', 'clinic', 'amenity'), TypeLieu.HOPITAL],
    [lieu('emergency', 'ambulance_station'), TypeLieu.POSTE_SECOURS],
    [lieu('tourism', 'guest_house', 'tourism'), TypeLieu.HOTEL],
    [lieu('barrier', 'toll_booth'), TypeLieu.PEAGE],
    [lieu('highway', 'services'), TypeLieu.AIRE_REPOS],
  ])('reprend les règles de l’import OSM (%o)', (entree, attendu) => {
    expect(typeLieuDepuisGeocodage(entree)).toBe(attendu);
  });

  it.each([
    [lieu('boundary', 'administrative', 'city'), TypeLieu.VILLE],
    [lieu('place', 'hamlet', 'village'), TypeLieu.VILLE],
    [lieu('boundary', 'administrative', 'city_district'), TypeLieu.QUARTIER],
    [lieu('highway', 'residential', 'road'), TypeLieu.RUE],
  ])('se fie à la nature de l’adresse pour les localités et les rues (%o)', (entree, attendu) => {
    expect(typeLieuDepuisGeocodage(entree)).toBe(attendu);
  });

  it('classe toute voie comme rue, et commerces, bureaux et ateliers comme entreprises', () => {
    expect(typeLieuDepuisGeocodage(lieu('highway', 'trunk'))).toBe(TypeLieu.RUE);
    expect(typeLieuDepuisGeocodage(lieu('shop', 'supermarket', 'shop'))).toBe(TypeLieu.ENTREPRISE);
    expect(typeLieuDepuisGeocodage(lieu('office', 'company', 'office'))).toBe(TypeLieu.ENTREPRISE);
    expect(typeLieuDepuisGeocodage(lieu('craft', 'tailor'))).toBe(TypeLieu.ENTREPRISE);
  });

  it('renvoie AUTRE pour le reste (université, pharmacie, région…)', () => {
    expect(typeLieuDepuisGeocodage(lieu('amenity', 'university', 'amenity'))).toBe(TypeLieu.AUTRE);
    expect(typeLieuDepuisGeocodage(lieu('boundary', 'administrative', 'state'))).toBe(TypeLieu.AUTRE);
  });
});
