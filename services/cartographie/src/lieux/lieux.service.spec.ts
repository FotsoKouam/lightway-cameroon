import { TypeLieu } from '@prisma/client';
import { ServiceExterieurIndisponible } from '../integration/erreurs-integration';
import { Geocodeur, LieuGeocode } from '../integration/geocodage/geocodeur';
import { CacheMemoire } from '../integration/provisoires/cache.provisoire';
import { RechercherLieuxDto } from './dto/rechercher-lieux.dto';
import { LieuxRepository } from './lieux.repository';
import {
  cleCache,
  fusionner,
  LieuxService,
  normaliserTexte,
  TTL_CACHE_DEGRADE_SECONDES,
  TTL_CACHE_SECONDES,
} from './lieux.service';
import { LieuTrouve } from './lieux.types';

const MVAN = { lat: 3.8226, lng: 11.5163 };

function lieuTrouve(id: number, pertinence: number, position = { lat: 3.8245, lng: 11.5213 }): LieuTrouve {
  return { id, nom: `Lieu ${id}`, type: TypeLieu.STATION_SERVICE, position, adresse: 'Yaoundé', pertinence };
}

const GEOCODE: LieuGeocode = {
  idOsm: 'W1',
  nom: 'Université de Yaoundé I',
  categorieOsm: 'amenity',
  typeOsm: 'university',
  typeAdresse: 'amenity',
  position: { lat: 3.8597, lng: 11.5002 },
  adresse: 'Yaoundé',
};

function demande(valeurs: Partial<RechercherLieuxDto>): RechercherLieuxDto {
  return Object.assign(new RechercherLieuxDto(), { q: 'total mvan', ...valeurs });
}

describe('normaliserTexte et cleCache', () => {
  it('normalise comme normaliser_texte() en base', () => {
    expect(normaliserTexte('  Hôpital  Général d’ÉBOLOWA ')).toBe('hopital general d’ebolowa');
  });

  it('regroupe les positions d’un même secteur d’environ 5 km', () => {
    expect(cleCache('Total  Mvan', 10, MVAN)).toBe('lieux:recherche:v1:total mvan:76:230:10');
    expect(cleCache('total mvan', 10, { lat: 3.84, lng: 11.53 })).toBe(cleCache('TOTAL MVAN', 10, MVAN));
    expect(cleCache('total mvan', 10, { lat: 3.86, lng: 11.53 })).not.toBe(cleCache('total mvan', 10, MVAN));
    expect(cleCache('total mvan', 5)).toBe('lieux:recherche:v1:total mvan:partout:5');
  });
});

describe('fusionner', () => {
  it('classe par pertinence, un lieu de Nominatim comptant au moins comme pertinent', () => {
    const locaux = [lieuTrouve(1, 0.9), lieuTrouve(2, 0.65), lieuTrouve(3, 0.5)];
    const geocodes = [lieuTrouve(10, 1), lieuTrouve(11, 0.2)];

    expect(fusionner(locaux, geocodes, 10).map((lieu) => lieu.id)).toEqual([10, 1, 2, 11, 3]);
  });

  it('garde l’ordre local à pertinence égale, retire les doublons et coupe à la limite', () => {
    const locaux = [lieuTrouve(1, 0.6), lieuTrouve(2, 0.6)];
    const geocodes = [lieuTrouve(2, 0.6), lieuTrouve(3, 0.6)];

    expect(fusionner(locaux, geocodes, 10).map((lieu) => lieu.id)).toEqual([1, 2, 3]);
    expect(fusionner(locaux, geocodes, 2).map((lieu) => lieu.id)).toEqual([1, 2]);
  });
});

describe('LieuxService', () => {
  let depot: { rechercher: jest.Mock; enregistrerGeocodes: jest.Mock };
  let geocodeur: { rechercher: jest.Mock };
  let cache: CacheMemoire;
  let service: LieuxService;

  beforeEach(() => {
    depot = { rechercher: jest.fn(), enregistrerGeocodes: jest.fn() };
    geocodeur = { rechercher: jest.fn() };
    cache = new CacheMemoire();
    service = new LieuxService(depot as unknown as LieuxRepository, geocodeur as unknown as Geocodeur, cache);
  });

  it('se contente de la base quand elle donne assez de résultats pertinents', async () => {
    depot.rechercher.mockResolvedValue([1, 2, 3, 4, 5].map((id) => lieuTrouve(id, 0.8)));

    const resultats = await service.rechercher(demande({ limite: 10 }));

    expect(resultats.map((lieu) => lieu.id)).toEqual([1, 2, 3, 4, 5]);
    expect(resultats[0]).not.toHaveProperty('pertinence');
    expect(resultats[0]).not.toHaveProperty('distanceMetres');
    expect(geocodeur.rechercher).not.toHaveBeenCalled();
  });

  it('demande moins de résultats pertinents quand la limite est plus petite que 5', async () => {
    depot.rechercher.mockResolvedValue([lieuTrouve(1, 0.8), lieuTrouve(2, 0.7)]);

    await service.rechercher(demande({ limite: 2 }));

    expect(geocodeur.rechercher).not.toHaveBeenCalled();
  });

  it('complète avec Nominatim, enregistre les lieux trouvés et les type', async () => {
    depot.rechercher.mockResolvedValue([lieuTrouve(1, 0.4)]);
    geocodeur.rechercher.mockResolvedValue([GEOCODE]);
    depot.enregistrerGeocodes.mockResolvedValue([lieuTrouve(42, 0.95)]);

    const resultats = await service.rechercher(demande({ q: 'universite', lat: MVAN.lat, lng: MVAN.lng, limite: 10 }));

    expect(geocodeur.rechercher).toHaveBeenCalledWith({ texte: 'universite', proche: MVAN, limite: 10 });
    expect(depot.enregistrerGeocodes).toHaveBeenCalledWith(
      [{ idOsm: 'W1', nom: GEOCODE.nom, type: TypeLieu.AUTRE, position: GEOCODE.position, adresse: 'Yaoundé', importance: 0 }],
      'universite',
    );
    expect(resultats.map((lieu) => lieu.id)).toEqual([42, 1]);
  });

  it('ajoute la distance en mètres quand la position est donnée', async () => {
    depot.rechercher.mockResolvedValue([1, 2, 3, 4, 5].map((id) => lieuTrouve(id, 0.8)));

    const [premier] = await service.rechercher(demande({ lat: MVAN.lat, lng: MVAN.lng, limite: 10 }));

    // Total Mvan (3.8245, 11.5213) depuis (3.8226, 11.5163) : environ 595 m
    expect(premier.distanceMetres).toBeGreaterThan(580);
    expect(premier.distanceMetres).toBeLessThan(610);
    expect(Number.isInteger(premier.distanceMetres)).toBe(true);
  });

  it('renvoie les résultats locaux si Nominatim est indisponible, gardés moins longtemps', async () => {
    depot.rechercher.mockResolvedValue([lieuTrouve(1, 0.4)]);
    geocodeur.rechercher.mockRejectedValue(new ServiceExterieurIndisponible('nominatim'));
    const ecrire = jest.spyOn(cache, 'ecrire');

    const resultats = await service.rechercher(demande({ limite: 10 }));

    expect(resultats.map((lieu) => lieu.id)).toEqual([1]);
    expect(ecrire).toHaveBeenCalledWith(expect.any(String), expect.any(Array), TTL_CACHE_DEGRADE_SECONDES);
  });

  it('laisse remonter une erreur qui ne vient pas d’un service extérieur', async () => {
    depot.rechercher.mockResolvedValue([]);
    geocodeur.rechercher.mockResolvedValue([GEOCODE]);
    depot.enregistrerGeocodes.mockRejectedValue(new Error('base en panne'));

    await expect(service.rechercher(demande({ limite: 10 }))).rejects.toThrow('base en panne');
  });

  it('sert la réponse du cache sans interroger la base, avec la distance de la nouvelle position', async () => {
    depot.rechercher.mockResolvedValue([1, 2, 3, 4, 5].map((id) => lieuTrouve(id, 0.8)));
    const ecrire = jest.spyOn(cache, 'ecrire');

    await service.rechercher(demande({ lat: MVAN.lat, lng: MVAN.lng, limite: 10 }));
    expect(ecrire).toHaveBeenCalledWith(expect.any(String), expect.any(Array), TTL_CACHE_SECONDES);

    // Même secteur, position un peu différente
    const [premier] = await service.rechercher(demande({ lat: 3.8245, lng: 11.5213, limite: 10 }));

    expect(depot.rechercher).toHaveBeenCalledTimes(1);
    expect(premier.distanceMetres).toBe(0);
  });
});
