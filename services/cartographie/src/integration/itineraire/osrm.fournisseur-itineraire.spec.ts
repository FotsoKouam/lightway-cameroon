import { ConfigService } from '@nestjs/config';
import { ItineraireIntrouvable, ServiceExterieurIndisponible } from '../erreurs-integration';
import {
  construireUrlOsrm,
  convertirEtape,
  convertirManoeuvre,
  DISTANCE_MAX_ACCROCHAGE_METRES,
  OsrmFournisseurItineraire,
} from './osrm.fournisseur-itineraire';
import { ReponseRouteOsrm } from './osrm.types';

const YAOUNDE = { lat: 3.8667, lng: 11.5167 };
const MVAN = { lat: 3.8245, lng: 11.5213 };

// Réponse OSRM réduite, sur le modèle d'une vraie réponse du serveur local
const REPONSE_OK: ReponseRouteOsrm = {
  code: 'Ok',
  routes: [
    {
      distance: 5432.6,
      duration: 456.4,
      geometry: {
        type: 'LineString',
        coordinates: [
          [11.5167, 3.8667],
          [11.52, 3.85],
          [11.5213, 3.8245],
        ],
      },
      legs: [
        {
          steps: [
            { maneuver: { type: 'depart', modifier: 'left', location: [11.5167, 3.8667] }, name: 'Rue 1.016', distance: 127.4, duration: 9.2 },
            { maneuver: { type: 'rotary', modifier: 'right', exit: 4, location: [11.517, 3.865] }, name: 'Boulevard du 20 Mai 1972', ref: 'N1', distance: 176, duration: 8 },
            { maneuver: { type: 'new name', modifier: 'straight', location: [11.52, 3.85] }, name: '', ref: 'N3', distance: 5129.2, duration: 439.2 },
            { maneuver: { type: 'arrive', modifier: 'right', location: [11.5213, 3.8245] }, name: 'Rue 8.240', distance: 0, duration: 0 },
          ],
        },
      ],
    },
  ],
  waypoints: [
    { distance: 26.7, location: [11.5169, 3.8668] },
    { distance: 12.1, location: [11.5212, 3.8246] },
  ],
};

function reponseHttp(corps: unknown, status = 200): Response {
  return { status, json: async () => corps } as Response;
}

describe('OsrmFournisseurItineraire', () => {
  let fournisseur: OsrmFournisseurItineraire;
  let fetchSimule: jest.SpyInstance;

  beforeEach(() => {
    const config = { getOrThrow: (cle: string) => ({ OSRM_URL: 'http://osrm.test:5000/', OSRM_DELAI_MS: 2000 })[cle] };
    fournisseur = new OsrmFournisseurItineraire(config as unknown as ConfigService);
    fetchSimule = jest.spyOn(global, 'fetch');
    // Les avertissements attendus (pannes simulées) ne polluent pas la sortie des tests
    jest.spyOn(fournisseur['logger'], 'warn').mockImplementation(() => undefined);
    jest.spyOn(fournisseur['logger'], 'error').mockImplementation(() => undefined);
  });

  afterEach(() => jest.restoreAllMocks());

  it('convertit la réponse OSRM en itinéraire indépendant du moteur', async () => {
    fetchSimule.mockResolvedValue(reponseHttp(REPONSE_OK));

    const itineraire = await fournisseur.calculerItineraire({ depart: YAOUNDE, arrivee: MVAN });

    expect(itineraire.distanceMetres).toBe(5433);
    expect(itineraire.dureeSecondes).toBe(456);
    expect(itineraire.geometrie).toEqual(REPONSE_OK.routes![0].geometry);
    expect(itineraire.etapes).toEqual([
      { typeManoeuvre: 'DEPART', position: YAOUNDE, nomRoute: 'Rue 1.016', sortieRondPoint: null, distanceMetres: 127, dureeSecondes: 9 },
      { typeManoeuvre: 'ROND_POINT', position: { lat: 3.865, lng: 11.517 }, nomRoute: 'Boulevard du 20 Mai 1972', sortieRondPoint: 4, distanceMetres: 176, dureeSecondes: 8 },
      { typeManoeuvre: 'TOUT_DROIT', position: { lat: 3.85, lng: 11.52 }, nomRoute: 'N3', sortieRondPoint: null, distanceMetres: 5129, dureeSecondes: 439 },
      { typeManoeuvre: 'ARRIVEE', position: MVAN, nomRoute: 'Rue 8.240', sortieRondPoint: null, distanceMetres: 0, dureeSecondes: 0 },
    ]);
  });

  it('se dit disponible quand « nearest » répond Ok, indisponible sinon, sans lever d’erreur', async () => {
    fetchSimule
      .mockResolvedValueOnce(reponseHttp({ code: 'Ok', waypoints: [] }))
      .mockResolvedValueOnce(reponseHttp({ code: 'InvalidUrl' }, 400))
      .mockRejectedValueOnce(new Error('ECONNREFUSED'));

    await expect(fournisseur.estDisponible()).resolves.toBe(true);
    expect(fetchSimule.mock.calls[0][0]).toBe('http://osrm.test:5000/nearest/v1/driving/11.5167,3.8667');
    await expect(fournisseur.estDisponible()).resolves.toBe(false);
    await expect(fournisseur.estDisponible()).resolves.toBe(false);
  });

  it('interroge l’URL OSRM configurée avec le délai d’attente', async () => {
    fetchSimule.mockResolvedValue(reponseHttp(REPONSE_OK));

    await fournisseur.calculerItineraire({ depart: YAOUNDE, arrivee: MVAN, capDepart: 270 });

    const [url, options] = fetchSimule.mock.calls[0];
    expect(url).toBe(construireUrlOsrm('http://osrm.test:5000/', { depart: YAOUNDE, arrivee: MVAN, capDepart: 270 }));
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it.each(['NoRoute', 'NoSegment'])('lève ItineraireIntrouvable si OSRM répond %s', async (code) => {
    fetchSimule.mockResolvedValue(reponseHttp({ code, message: 'Impossible route' }, 400));

    await expect(fournisseur.calculerItineraire({ depart: YAOUNDE, arrivee: MVAN })).rejects.toBeInstanceOf(
      ItineraireIntrouvable,
    );
  });

  it('lève ItineraireIntrouvable si une position est trop loin de toute route (point en mer)', async () => {
    const loinDeTout = { ...REPONSE_OK, waypoints: [REPONSE_OK.waypoints![0], { distance: 500_367, location: [8.99, 4.09] as [number, number] }] };
    fetchSimule.mockResolvedValue(reponseHttp(loinDeTout));

    await expect(fournisseur.calculerItineraire({ depart: YAOUNDE, arrivee: { lat: 2, lng: 5 } })).rejects.toMatchObject({
      name: 'ItineraireIntrouvable',
      cause: 'arrivee',
    });
  });

  it('indique quand c’est le départ qui est loin de toute route', async () => {
    const departPerdu = { ...REPONSE_OK, waypoints: [{ distance: 4_200, location: [13.0, 3.2] as [number, number] }, REPONSE_OK.waypoints![1]] };
    fetchSimule.mockResolvedValue(reponseHttp(departPerdu));

    const erreur = await fournisseur.calculerItineraire({ depart: { lat: 3.2, lng: 13 }, arrivee: MVAN }).catch((e: unknown) => e);

    expect(erreur).toBeInstanceOf(ItineraireIntrouvable);
    expect((erreur as ItineraireIntrouvable).cause).toBe('depart');
  });

  it('accepte une position accrochée à la limite autorisée', async () => {
    const limite = { ...REPONSE_OK, waypoints: [{ distance: DISTANCE_MAX_ACCROCHAGE_METRES, location: [11.5, 3.8] as [number, number] }] };
    fetchSimule.mockResolvedValue(reponseHttp(limite));

    await expect(fournisseur.calculerItineraire({ depart: YAOUNDE, arrivee: MVAN })).resolves.toBeDefined();
  });

  it.each([
    ['le serveur ne répond pas', () => Promise.reject(new TypeError('fetch failed'))],
    ['le délai est dépassé', () => Promise.reject(new DOMException('timeout', 'TimeoutError'))],
    ['le serveur renvoie une erreur 500', () => Promise.resolve(reponseHttp('erreur', 500))],
    ['la requête est refusée (InvalidQuery)', () => Promise.resolve(reponseHttp({ code: 'InvalidQuery' }, 400))],
    ['la réponse ne contient aucun trajet', () => Promise.resolve(reponseHttp({ code: 'Ok', routes: [] }))],
  ])('lève ServiceExterieurIndisponible si %s', async (_cas, reponse) => {
    fetchSimule.mockImplementation(reponse);

    const erreur = await fournisseur.calculerItineraire({ depart: YAOUNDE, arrivee: MVAN }).catch((e) => e);

    expect(erreur).toBeInstanceOf(ServiceExterieurIndisponible);
    expect(erreur.service).toBe('osrm');
  });
});

describe('construireUrlOsrm', () => {
  it('place les coordonnées en lng,lat et demande la géométrie complète et les étapes', () => {
    const url = new URL(construireUrlOsrm('http://localhost:5000', { depart: YAOUNDE, arrivee: MVAN }));

    expect(url.pathname).toBe('/route/v1/driving/11.5167,3.8667;11.5213,3.8245');
    expect(url.searchParams.get('overview')).toBe('full');
    expect(url.searchParams.get('geometries')).toBe('geojson');
    expect(url.searchParams.get('steps')).toBe('true');
    expect(url.searchParams.has('bearings')).toBe(false);
  });

  it('transmet le cap du départ avec une tolérance de 45°, rien pour l’arrivée', () => {
    const url = new URL(construireUrlOsrm('http://localhost:5000/', { depart: YAOUNDE, arrivee: MVAN, capDepart: 359.6 }));

    expect(url.pathname.startsWith('/route/v1/driving/')).toBe(true);
    expect(url.searchParams.get('bearings')).toBe('0,45;');
  });
});

describe('convertirManoeuvre', () => {
  it.each([
    ['depart', 'left', 'DEPART'],
    ['arrive', 'right', 'ARRIVEE'],
    ['roundabout', 'right', 'ROND_POINT'],
    ['rotary', 'left', 'ROND_POINT'],
    ['roundabout turn', 'right', 'ROND_POINT'],
    ['exit roundabout', 'slight right', 'SORTIE_ROND_POINT'],
    ['exit rotary', 'right', 'SORTIE_ROND_POINT'],
    ['turn', 'left', 'TOURNER_GAUCHE'],
    ['turn', 'sharp left', 'TOURNER_GAUCHE'],
    ['fork', 'slight left', 'SERRER_GAUCHE'],
    ['turn', 'right', 'TOURNER_DROITE'],
    ['end of road', 'sharp right', 'TOURNER_DROITE'],
    ['merge', 'slight right', 'SERRER_DROITE'],
    ['continue', 'uturn', 'DEMI_TOUR'],
    ['new name', 'straight', 'TOUT_DROIT'],
    ['notification', undefined, 'TOUT_DROIT'],
  ])('%s / %s → %s', (type, modifier, attendu) => {
    expect(convertirManoeuvre(type, modifier)).toBe(attendu);
  });
});

describe('convertirEtape', () => {
  it('prend la référence de la route quand le nom est vide, et null si les deux manquent', () => {
    const base = { maneuver: { type: 'turn', modifier: 'left', location: [11.5, 3.8] as [number, number] }, distance: 10, duration: 1 };

    expect(convertirEtape({ ...base, name: '', ref: 'N3' }).nomRoute).toBe('N3');
    expect(convertirEtape({ ...base, name: '  ' }).nomRoute).toBeNull();
  });

  it('ne garde le numéro de sortie que pour les ronds-points', () => {
    const etape = convertirEtape({ maneuver: { type: 'turn', modifier: 'right', exit: 2, location: [11.5, 3.8] }, name: 'N3', distance: 10, duration: 1 });

    expect(etape.sortieRondPoint).toBeNull();
  });
});
