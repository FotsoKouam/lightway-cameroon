import { HttpStatus } from '@nestjs/common';
import { StatutTrajet, TypeLieu } from '@prisma/client';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { ItineraireIntrouvable, ServiceExterieurIndisponible } from '../integration/erreurs-integration';
import { FournisseurItineraire, Itineraire } from '../integration/itineraire/fournisseur-itineraire';
import { VerificateurConsentement } from '../integration/utilisateurs/verificateur-consentement';
import { LieuxRepository } from '../lieux/lieux.repository';
import { Lieu } from '../lieux/lieux.types';
import { SyntheseService } from './synthese/synthese.service';
import { TrajetsRepository } from './trajets.repository';
import { DISTANCE_DOUBLON_METRES, FENETRE_DOUBLON_MS, TrajetsService, versReponse } from './trajets.service';
import { Synthese, TrajetEnregistre } from './trajets.types';

const COMPTE = 7;
const YAOUNDE = { lat: 3.8667, lng: 11.5167 };
const MVAN: Lieu = { id: 1890, nom: 'Total Mvan', type: TypeLieu.STATION_SERVICE, position: { lat: 3.8284, lng: 11.5179 }, adresse: 'Yaoundé' };

const ITINERAIRE: Itineraire = {
  geometrie: { type: 'LineString', coordinates: [[11.5167, 3.8667], [11.5179, 3.8284]] },
  distanceMetres: 5296,
  dureeSecondes: 540,
  etapes: [
    { typeManoeuvre: 'DEPART', position: YAOUNDE, nomRoute: 'N3', sortieRondPoint: null, distanceMetres: 5296, dureeSecondes: 540 },
    { typeManoeuvre: 'ARRIVEE', position: MVAN.position, nomRoute: null, sortieRondPoint: null, distanceMetres: 0, dureeSecondes: 0 },
  ],
};

const SYNTHESE: Synthese = {
  distanceMetres: 5296,
  dureeEstimeeSecondes: 540,
  peages: 0,
  zonesDangereuses: 0,
  pointsRoutiers: { total: 0, parFamille: [] },
  lieux: { stationsService: 4, airesRepos: 0, hopitaux: 2, hotels: 3 },
  travaux: null,
  controlesSignales: null,
  zonesAccidentogenes: null,
  meteo: null,
  dateCalcul: '2026-12-30T21:00:00.000Z',
};

function enregistre(valeurs: Partial<TrajetEnregistre> = {}): TrajetEnregistre {
  return {
    id: 3,
    compteId: COMPTE,
    lieuDestinationId: MVAN.id,
    statut: StatutTrajet.PREPARE,
    depart: YAOUNDE,
    distanceMetres: 5296,
    dureeEstimeeSecondes: 540,
    geometrie: ITINERAIRE.geometrie,
    instructions: [],
    synthese: null,
    nbRecalculs: 0,
    distanceParcourueMetres: null,
    dateCreation: new Date('2026-12-30T21:00:00.000Z'),
    dateDebut: null,
    dateFin: null,
    ...valeurs,
  };
}

async function attendreErreur(promesse: Promise<unknown>, statut: number, code: CodeErreur, message?: string) {
  const erreur = await promesse.catch((e: unknown) => e);
  expect(erreur).toBeInstanceOf(ErreurApi);
  expect((erreur as ErreurApi).getStatus()).toBe(statut);
  expect((erreur as ErreurApi).getResponse()).toMatchObject({ code, ...(message ? { message } : {}) });
}

describe('versReponse', () => {
  it('garde compteId et lieuDestinationId internes et joint la destination', () => {
    const reponse = versReponse(enregistre(), MVAN);

    expect(reponse).not.toHaveProperty('compteId');
    expect(reponse).not.toHaveProperty('lieuDestinationId');
    expect(reponse.destination).toBe(MVAN);
  });
});

describe('TrajetsService.preparer', () => {
  let depot: { creer: jest.Mock; trouver: jest.Mock; trouverPrepareRecent: jest.Mock };
  let lieux: { trouverParId: jest.Mock };
  let itineraires: { calculerItineraire: jest.Mock };
  let consentement: { estAccorde: jest.Mock };
  let syntheses: { calculer: jest.Mock };
  let service: TrajetsService;

  beforeEach(() => {
    depot = {
      creer: jest.fn().mockResolvedValue(3),
      trouver: jest.fn().mockResolvedValue(enregistre()),
      trouverPrepareRecent: jest.fn().mockResolvedValue(null),
    };
    lieux = { trouverParId: jest.fn().mockResolvedValue(MVAN) };
    itineraires = { calculerItineraire: jest.fn().mockResolvedValue(ITINERAIRE) };
    consentement = { estAccorde: jest.fn().mockResolvedValue(true) };
    syntheses = { calculer: jest.fn().mockResolvedValue(SYNTHESE) };
    service = new TrajetsService(
      depot as unknown as TrajetsRepository,
      lieux as unknown as LieuxRepository,
      itineraires as unknown as FournisseurItineraire,
      consentement as unknown as VerificateurConsentement,
      syntheses as unknown as SyntheseService,
    );
  });

  it('calcule l’itinéraire avec le cap, rédige les instructions et enregistre le trajet', async () => {
    const trajet = await service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id, cap: 180 });

    expect(consentement.estAccorde).toHaveBeenCalledWith(COMPTE, 'COLLECTE_POSITION');
    expect(itineraires.calculerItineraire).toHaveBeenCalledWith({ depart: YAOUNDE, arrivee: MVAN.position, capDepart: 180 });
    const enregistrement = depot.creer.mock.calls[0][0];
    expect(enregistrement).toMatchObject({
      compteId: COMPTE,
      depart: YAOUNDE,
      capDepart: 180,
      lieuDestinationId: MVAN.id,
      distanceMetres: 5296,
      dureeEstimeeSecondes: 540,
      synthese: SYNTHESE,
    });
    expect(syntheses.calculer).toHaveBeenCalledWith(ITINERAIRE);
    expect(enregistrement.instructions.map((i: { texteFr: string }) => i.texteFr)).toEqual([
      'Partez sur N3',
      'Arrivée à destination : Total Mvan',
    ]);
    expect(depot.trouver).toHaveBeenCalledWith(COMPTE, 3);
    expect(trajet).toMatchObject({ id: 3, statut: 'PREPARE', destination: MVAN });
  });

  it('renvoie la synthèse enregistrée, sans nouveau calcul', async () => {
    const lire = jest.fn().mockResolvedValueOnce(SYNTHESE).mockResolvedValueOnce(undefined).mockResolvedValueOnce(null);
    Object.assign(depot, { trouverSynthese: lire });

    await expect(service.synthese(COMPTE, 3)).resolves.toEqual(SYNTHESE);
    expect(lire).toHaveBeenCalledWith(COMPTE, 3);
    // Trajet inexistant ou d'un autre compte
    await attendreErreur(service.synthese(COMPTE, 4), HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Trajet introuvable.');
    // Trajet antérieur au calcul de la synthèse
    await attendreErreur(service.synthese(COMPTE, 5), HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND);
    expect(syntheses.calculer).not.toHaveBeenCalled();
  });

  it('enregistre un cap absent comme null', async () => {
    await service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id });

    expect(depot.creer.mock.calls[0][0].capDepart).toBeNull();
    expect(itineraires.calculerItineraire.mock.calls[0][0].capDepart).toBeUndefined();
  });

  it('refuse sans consentement (403), avant tout calcul', async () => {
    consentement.estAccorde.mockResolvedValue(false);

    await attendreErreur(service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id }), HttpStatus.FORBIDDEN, CodeErreur.CONSENTEMENT_REQUIS);
    expect(lieux.trouverParId).not.toHaveBeenCalled();
    expect(itineraires.calculerItineraire).not.toHaveBeenCalled();
  });

  it('répond 503 si le consentement ne peut pas être vérifié', async () => {
    consentement.estAccorde.mockRejectedValue(new ServiceExterieurIndisponible('utilisateurs'));

    await attendreErreur(service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id }), HttpStatus.SERVICE_UNAVAILABLE, CodeErreur.SERVICE_UNAVAILABLE);
  });

  it('répond 404 si la destination n’existe pas', async () => {
    lieux.trouverParId.mockResolvedValue(null);

    await attendreErreur(service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: 1 }), HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Lieu de destination introuvable.');
  });

  it('renvoie le trajet déjà préparé quand la même demande revient dans les 10 s', async () => {
    depot.trouverPrepareRecent.mockResolvedValue(3);
    const avant = Date.now();

    const trajet = await service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id });

    const [compte, lieu, depart, depuis, distance] = depot.trouverPrepareRecent.mock.calls[0];
    expect([compte, lieu, depart, distance]).toEqual([COMPTE, MVAN.id, YAOUNDE, DISTANCE_DOUBLON_METRES]);
    expect(avant - (depuis as Date).getTime()).toBeGreaterThanOrEqual(FENETRE_DOUBLON_MS - 50);
    expect(itineraires.calculerItineraire).not.toHaveBeenCalled();
    expect(depot.creer).not.toHaveBeenCalled();
    expect(trajet).toMatchObject({ id: 3, destination: MVAN });
  });

  it('vérifie le consentement même pour une demande en double', async () => {
    depot.trouverPrepareRecent.mockResolvedValue(3);
    consentement.estAccorde.mockResolvedValue(false);

    await attendreErreur(service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id }), HttpStatus.FORBIDDEN, CodeErreur.CONSENTEMENT_REQUIS);
    expect(depot.trouverPrepareRecent).not.toHaveBeenCalled();
  });

  it('ne prépare qu’une fois deux demandes identiques simultanées (bouton touché deux fois)', async () => {
    const demande = { depart: YAOUNDE, idLieuDestination: MVAN.id, cap: 90 };

    const [a, b] = await Promise.all([service.preparer(COMPTE, demande), service.preparer(COMPTE, { ...demande })]);

    expect(a).toBe(b);
    expect(itineraires.calculerItineraire).toHaveBeenCalledTimes(1);
    expect(depot.creer).toHaveBeenCalledTimes(1);
  });

  it('prépare séparément deux demandes différentes, et oublie une demande terminée', async () => {
    await Promise.all([
      service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id }),
      service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id, cap: 90 }),
      service.preparer(8, { depart: YAOUNDE, idLieuDestination: MVAN.id }),
    ]);
    expect(depot.creer).toHaveBeenCalledTimes(3);

    // Après la fin de la première, la même demande repasse par le contrôle en base
    await service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id });
    expect(depot.trouverPrepareRecent).toHaveBeenCalledTimes(4);
  });

  it('transmet la même erreur aux deux demandes simultanées, puis accepte un nouvel essai', async () => {
    itineraires.calculerItineraire.mockRejectedValueOnce(new ServiceExterieurIndisponible('osrm'));
    const demande = { depart: YAOUNDE, idLieuDestination: MVAN.id };

    const resultats = await Promise.allSettled([service.preparer(COMPTE, demande), service.preparer(COMPTE, demande)]);
    expect(resultats.map((r) => r.status)).toEqual(['rejected', 'rejected']);

    await expect(service.preparer(COMPTE, demande)).resolves.toMatchObject({ id: 3 });
    expect(itineraires.calculerItineraire).toHaveBeenCalledTimes(2);
  });

  it.each<[string, unknown, number, string]>([
    ['aucun chemin', new ItineraireIntrouvable(), HttpStatus.NOT_FOUND, 'Destination hors de la zone couverte'],
    ['destination loin de toute route', new ItineraireIntrouvable('arrivee'), HttpStatus.NOT_FOUND, 'Destination hors de la zone couverte'],
    ['départ loin de toute route', new ItineraireIntrouvable('depart'), HttpStatus.NOT_FOUND, 'Aucune route connue à proximité de votre position'],
    ['OSRM en panne', new ServiceExterieurIndisponible('osrm'), HttpStatus.SERVICE_UNAVAILABLE, "Calcul d'itinéraire indisponible, réessayez"],
  ])('traduit « %s » pour le mobile', async (_cas, erreur, statut, message) => {
    itineraires.calculerItineraire.mockRejectedValue(erreur);

    const resultat = await service.preparer(COMPTE, { depart: YAOUNDE, idLieuDestination: MVAN.id }).catch((e: unknown) => e);

    expect((resultat as ErreurApi).getStatus()).toBe(statut);
    expect((resultat as ErreurApi).getResponse()).toMatchObject({ message });
    expect(depot.creer).not.toHaveBeenCalled();
  });
});
