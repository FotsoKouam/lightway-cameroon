import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ServiceExterieurIndisponible } from '../erreurs-integration';
import {
  construireAdresse,
  construireUrlNominatim,
  convertirResultat,
  INTERVALLE_MIN_MS,
  NominatimGeocodeur,
  ResultatNominatim,
} from './nominatim.geocodeur';

// Résultat réduit, sur le modèle d'une vraie réponse jsonv2 du serveur public
const UNIVERSITE: ResultatNominatim = {
  osm_type: 'way',
  osm_id: 172345678,
  lat: '3.8597',
  lon: '11.5002',
  category: 'amenity',
  type: 'university',
  addresstype: 'amenity',
  name: 'Université de Yaoundé I',
  display_name: "Université de Yaoundé I, Rue de l'Université, Centre Administratif, Yaoundé, Mfoundi, Centre, Cameroun",
  address: { amenity: 'Université de Yaoundé I', road: "Rue de l'Université", suburb: 'Centre Administratif', city: 'Yaoundé' },
};

function reponseHttp(corps: unknown, status = 200): Response {
  return { status, ok: status >= 200 && status < 300, json: async () => corps } as Response;
}

describe('construireUrlNominatim', () => {
  it('limite la recherche au Cameroun, en français, au format jsonv2', () => {
    const url = new URL(construireUrlNominatim('https://nominatim.test/', { texte: 'mvan', limite: 5 }));

    expect(url.origin + url.pathname).toBe('https://nominatim.test/search');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: 'mvan',
      format: 'jsonv2',
      countrycodes: 'cm',
      limit: '5',
      addressdetails: '1',
      'accept-language': 'fr',
    });
  });

  it('favorise une zone d’environ 55 km autour de l’utilisateur, sans l’imposer', () => {
    const url = new URL(construireUrlNominatim('https://nominatim.test', { texte: 'mvan', limite: 5, proche: { lat: 3.8, lng: 11.5 } }));

    expect(url.searchParams.get('viewbox')).toBe('11.00000,4.30000,12.00000,3.30000');
    expect(url.searchParams.has('bounded')).toBe(false);
  });
});

describe('convertirResultat', () => {
  it('donne l’identifiant OSM, le nom, les étiquettes, la position et l’adresse', () => {
    expect(convertirResultat(UNIVERSITE)).toEqual({
      idOsm: 'W172345678',
      nom: 'Université de Yaoundé I',
      categorieOsm: 'amenity',
      typeOsm: 'university',
      typeAdresse: 'amenity',
      position: { lat: 3.8597, lng: 11.5002 },
      adresse: "Rue de l'Université, Centre Administratif, Yaoundé",
    });
  });

  it('préfixe les nœuds par N et les relations par R', () => {
    expect(convertirResultat({ ...UNIVERSITE, osm_type: 'node' })?.idOsm).toBe('N172345678');
    expect(convertirResultat({ ...UNIVERSITE, osm_type: 'relation' })?.idOsm).toBe('R172345678');
  });

  it('prend le début de display_name quand le lieu n’a pas de nom', () => {
    expect(convertirResultat({ ...UNIVERSITE, name: '' })?.nom).toBe('Université de Yaoundé I');
  });

  it('écarte un résultat sans identifiant OSM ou sans position valide', () => {
    expect(convertirResultat({ ...UNIVERSITE, osm_type: undefined })).toBeNull();
    expect(convertirResultat({ ...UNIVERSITE, osm_id: undefined })).toBeNull();
    expect(convertirResultat({ ...UNIVERSITE, lat: 'abc' })).toBeNull();
  });
});

describe('construireAdresse', () => {
  it('assemble rue, quartier et ville, sans répéter le nom du lieu', () => {
    expect(construireAdresse({ road: 'Rue 1.016', suburb: 'Mvan', city: 'Yaoundé' }, 'Total Mvan')).toBe('Rue 1.016, Mvan, Yaoundé');
    expect(construireAdresse({ suburb: 'Mvan', city: 'Yaoundé' }, 'Mvan')).toBe('Yaoundé');
  });

  it('se rabat sur town, village ou county pour la ville', () => {
    expect(construireAdresse({ village: 'Awaé' }, 'Hôpital')).toBe('Awaé');
    expect(construireAdresse({ county: 'Mfoundi' }, 'Lieu')).toBe('Mfoundi');
  });

  it('renvoie null sans détails d’adresse utilisables', () => {
    expect(construireAdresse(undefined, 'Yaoundé')).toBeNull();
    expect(construireAdresse({ city: 'Yaoundé' }, 'Yaoundé')).toBeNull();
  });
});

describe('NominatimGeocodeur', () => {
  let geocodeur: NominatimGeocodeur;
  let fetchSimule: jest.SpyInstance;
  let maintenant: number;

  beforeEach(() => {
    const valeurs: Record<string, unknown> = {
      NOMINATIM_URL: 'https://nominatim.test',
      NOMINATIM_USER_AGENT: 'LightWayCameroon-test/0.1',
      NOMINATIM_DELAI_MS: 1500,
    };
    geocodeur = new NominatimGeocodeur({ getOrThrow: (cle: string) => valeurs[cle] } as unknown as ConfigService);
    fetchSimule = jest.spyOn(global, 'fetch');
    maintenant = 1_000_000;
    jest.spyOn(Date, 'now').mockImplementation(() => maintenant);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('s’identifie par son User-Agent et convertit les résultats', async () => {
    fetchSimule.mockResolvedValue(reponseHttp([UNIVERSITE, { ...UNIVERSITE, osm_id: undefined }]));

    const lieux = await geocodeur.rechercher({ texte: 'universite', limite: 5 });

    expect(lieux.map((lieu) => lieu.idOsm)).toEqual(['W172345678']);
    const [, options] = fetchSimule.mock.calls[0];
    expect(options.headers['User-Agent']).toBe('LightWayCameroon-test/0.1');
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it('refuse un appel à moins d’une seconde du précédent, sans interroger Nominatim', async () => {
    fetchSimule.mockResolvedValue(reponseHttp([]));
    await geocodeur.rechercher({ texte: 'mvan', limite: 5 });

    maintenant += INTERVALLE_MIN_MS - 1;
    await expect(geocodeur.rechercher({ texte: 'mvan', limite: 5 })).rejects.toBeInstanceOf(ServiceExterieurIndisponible);
    expect(fetchSimule).toHaveBeenCalledTimes(1);

    maintenant += 1;
    await expect(geocodeur.rechercher({ texte: 'mvan', limite: 5 })).resolves.toEqual([]);
    expect(fetchSimule).toHaveBeenCalledTimes(2);
  });

  it.each([
    ['une erreur réseau', () => Promise.reject(new TypeError('fetch failed'))],
    ['un délai dépassé', () => Promise.reject(new DOMException('timeout', 'TimeoutError'))],
    ['une réponse HTTP 429 (trop de requêtes)', () => Promise.resolve(reponseHttp({ error: 'too many' }, 429))],
    ['une réponse HTTP 503', () => Promise.resolve(reponseHttp('', 503))],
    ['une réponse qui n’est pas une liste', () => Promise.resolve(reponseHttp({ error: 'bad' }))],
  ])('signale Nominatim indisponible sur %s', async (_cas, reponse) => {
    fetchSimule.mockImplementation(reponse);

    const erreur = await geocodeur.rechercher({ texte: 'mvan', limite: 5 }).catch((e: unknown) => e);

    expect(erreur).toBeInstanceOf(ServiceExterieurIndisponible);
    expect((erreur as ServiceExterieurIndisponible).service).toBe('nominatim');
  });
});
