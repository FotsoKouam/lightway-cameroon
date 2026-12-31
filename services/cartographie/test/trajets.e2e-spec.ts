import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TypeLieu } from '@prisma/client';
import { createHmac } from 'crypto';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';
import { FournisseurItineraire } from '../src/integration/itineraire/fournisseur-itineraire';
import { ClientUtilisateurs } from '../src/integration/utilisateurs/client-utilisateurs';
import { LieuxRepository } from '../src/lieux/lieux.repository';
import { TrajetsRepository } from '../src/trajets/trajets.repository';

// Secret réellement chargé par l'application (.env en local, valeur factice en CI)
let SECRET = 'secret-de-test';

function jeton(compteId = 7): string {
  const encoder = (objet: object) => Buffer.from(JSON.stringify(objet)).toString('base64url');
  const maintenant = Math.floor(Date.now() / 1000);
  const contenu = { sub: String(compteId), sid: 1, nature: 'CONDUCTEUR', droits: [], langue: 'FR', iat: maintenant, exp: maintenant + 300 };
  const corps = `${encoder({ alg: 'HS256', typ: 'JWT' })}.${encoder(contenu)}`;
  return `${corps}.${createHmac('sha256', SECRET).update(corps).digest('base64url')}`;
}

const YAOUNDE = { lat: 3.8667, lng: 11.5167 };
const MVAN = { id: 1890, nom: 'Total Mvan', type: TypeLieu.STATION_SERVICE, position: { lat: 3.8284, lng: 11.5179 }, adresse: 'Yaoundé' };
const GEOMETRIE = { type: 'LineString', coordinates: [[11.5167, 3.8667], [11.5179, 3.8284]] };

describe('POST /api/carto/trajets (e2e)', () => {
  let app: INestApplication;
  const trajets = { creer: jest.fn(), trouver: jest.fn(), trouverSynthese: jest.fn(), trouverPrepareRecent: jest.fn() };
  const lieux = { trouverParId: jest.fn(), compterLeLong: jest.fn() };
  const itineraires = { calculerItineraire: jest.fn() };
  const utilisateurs = { consentementAccorde: jest.fn(), journaliser: jest.fn() };

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/lightway_carto';
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(TrajetsRepository)
      .useValue(trajets)
      .overrideProvider(LieuxRepository)
      .useValue(lieux)
      .overrideProvider(FournisseurItineraire)
      .useValue(itineraires)
      .overrideProvider(ClientUtilisateurs)
      .useValue(utilisateurs)
      .compile();
    SECRET = module.get(ConfigService).getOrThrow<string>('JWT_SECRET');
    app = module.createNestApplication();
    configurerApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    utilisateurs.consentementAccorde.mockResolvedValue(true);
    lieux.trouverParId.mockResolvedValue(MVAN);
    lieux.compterLeLong.mockResolvedValue({ stationsService: 4, airesRepos: 0, hopitaux: 2, hotels: 3, peages: 1 });
    itineraires.calculerItineraire.mockResolvedValue({
      geometrie: GEOMETRIE,
      distanceMetres: 5296,
      dureeSecondes: 540,
      etapes: [
        { typeManoeuvre: 'DEPART', position: YAOUNDE, nomRoute: 'N3', sortieRondPoint: null, distanceMetres: 5296, dureeSecondes: 540 },
        { typeManoeuvre: 'ARRIVEE', position: MVAN.position, nomRoute: null, sortieRondPoint: null, distanceMetres: 0, dureeSecondes: 0 },
      ],
    });
    trajets.creer.mockResolvedValue(3);
    trajets.trouverPrepareRecent.mockResolvedValue(null);
    trajets.trouver.mockImplementation(async () => ({
      ...trajets.creer.mock.calls[0][0],
      id: 3,
      statut: 'PREPARE',
      nbRecalculs: 0,
      distanceParcourueMetres: null,
      dateCreation: new Date('2026-12-30T21:00:00.000Z'),
      dateDebut: null,
      dateFin: null,
    }));
  });

  const preparer = (corps: object, compteId = 7) =>
    request(app.getHttpServer()).post('/api/carto/trajets').set('Authorization', `Bearer ${jeton(compteId)}`).send(corps);

  it('exige un jeton', async () => {
    await request(app.getHttpServer()).post('/api/carto/trajets').send({ depart: YAOUNDE, idLieuDestination: 1890 }).expect(401);
  });

  it('prépare le trajet (201) au format du contrat', async () => {
    const reponse = await preparer({ depart: YAOUNDE, idLieuDestination: 1890, cap: 270 }).expect(201);

    expect(reponse.body).toEqual({
      id: 3,
      statut: 'PREPARE',
      depart: YAOUNDE,
      destination: MVAN,
      distanceMetres: 5296,
      dureeEstimeeSecondes: 540,
      geometrie: GEOMETRIE,
      instructions: [
        expect.objectContaining({ ordre: 1, type: 'DEPART', texteFr: 'Partez sur N3', texteEn: 'Head out on N3' }),
        expect.objectContaining({ ordre: 2, type: 'ARRIVEE', texteFr: 'Arrivée à destination : Total Mvan' }),
      ],
      synthese: {
        distanceMetres: 5296,
        dureeEstimeeSecondes: 540,
        peages: 1,
        zonesDangereuses: 0,
        pointsRoutiers: { total: 0, parFamille: [] },
        lieux: { stationsService: 4, airesRepos: 0, hopitaux: 2, hotels: 3 },
        travaux: null,
        controlesSignales: null,
        zonesAccidentogenes: null,
        meteo: null,
        dateCalcul: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
      },
      nbRecalculs: 0,
      distanceParcourueMetres: null,
      dateCreation: '2026-12-30T21:00:00.000Z',
      dateDebut: null,
      dateFin: null,
    });
    expect(reponse.body).not.toHaveProperty('compteId');
    expect(utilisateurs.consentementAccorde).toHaveBeenCalledWith(7, 'COLLECTE_POSITION');
  });

  it.each([
    ['départ hors du Cameroun', { depart: { lat: 48.85, lng: 2.35 }, idLieuDestination: 1890 }, 'depart.lat'],
    ['départ absent', { idLieuDestination: 1890 }, 'depart'],
    ['latitude en texte', { depart: { lat: '3.8', lng: 11.5 }, idLieuDestination: 1890 }, 'depart.lat'],
    ['destination absente', { depart: YAOUNDE }, 'idLieuDestination'],
    ['cap de 360', { depart: YAOUNDE, idLieuDestination: 1890, cap: 360 }, 'cap'],
    ['champ inconnu', { depart: YAOUNDE, idLieuDestination: 1890, compteId: 8 }, 'compteId'],
  ])('refuse %s (400)', async (_cas, corps, champ) => {
    const reponse = await preparer(corps).expect(400);

    expect(reponse.body.details.map((detail: { champ: string }) => detail.champ)).toContain(champ);
    expect(itineraires.calculerItineraire).not.toHaveBeenCalled();
  });

  it('répond 403 CONSENTEMENT_REQUIS sans consentement', async () => {
    utilisateurs.consentementAccorde.mockResolvedValue(false);

    const reponse = await preparer({ depart: YAOUNDE, idLieuDestination: 1890 }).expect(403);
    expect(reponse.body.code).toBe('CONSENTEMENT_REQUIS');
  });

  it('limite les préparations à 10 par minute et par compte (429 avec Retry-After)', async () => {
    const corps = { depart: YAOUNDE, idLieuDestination: 1890 };
    for (let i = 0; i < 10; i++) await preparer(corps, 99).expect(201);

    const reponse = await preparer(corps, 99).expect(429);

    expect(reponse.body).toEqual({ code: 'TOO_MANY_REQUESTS', message: expect.any(String), retryAfterSeconds: expect.any(Number) });
    expect(Number(reponse.headers['retry-after'])).toBe(reponse.body.retryAfterSeconds);
    // Les autres comptes ne sont pas touchés
    await preparer(corps, 98).expect(201);
  });

  it('renvoie le trajet déjà préparé quand la même demande revient (envoi en double)', async () => {
    trajets.trouverPrepareRecent.mockResolvedValue(3);
    trajets.trouver.mockResolvedValue({
      id: 3,
      compteId: 7,
      statut: 'PREPARE',
      depart: YAOUNDE,
      lieuDestinationId: 1890,
      distanceMetres: 5296,
      dureeEstimeeSecondes: 540,
      geometrie: GEOMETRIE,
      instructions: [],
      synthese: null,
      nbRecalculs: 0,
      distanceParcourueMetres: null,
      dateCreation: new Date('2026-12-30T21:00:00.000Z'),
      dateDebut: null,
      dateFin: null,
    });

    const reponse = await preparer({ depart: YAOUNDE, idLieuDestination: 1890 }).expect(201);

    expect(reponse.body.id).toBe(3);
    expect(itineraires.calculerItineraire).not.toHaveBeenCalled();
    expect(trajets.creer).not.toHaveBeenCalled();
  });

  describe('GET /api/carto/trajets/:id/synthese', () => {
    const lire = (id: string, compteId = 7) =>
      request(app.getHttpServer()).get(`/api/carto/trajets/${id}/synthese`).set('Authorization', `Bearer ${jeton(compteId)}`);

    it('renvoie la synthèse enregistrée, clés dans l’ordre du contrat', async () => {
      const synthese = {
        distanceMetres: 5296,
        dureeEstimeeSecondes: 540,
        peages: 1,
        zonesDangereuses: 0,
        pointsRoutiers: { total: 0, parFamille: [] },
        lieux: { stationsService: 4, airesRepos: 0, hopitaux: 2, hotels: 3 },
        travaux: null,
        controlesSignales: null,
        zonesAccidentogenes: null,
        meteo: null,
        dateCalcul: '2026-12-30T21:00:00.000Z',
      };
      // Ordre de clés quelconque, comme le renvoie une colonne jsonb
      const melangee = Object.fromEntries(Object.entries(synthese).reverse());
      trajets.trouverSynthese.mockResolvedValue(melangee);

      const reponse = await lire('3', 42).expect(200);

      expect(reponse.body).toEqual(synthese);
      expect(Object.keys(reponse.body)).toEqual(Object.keys(synthese));
      expect(trajets.trouverSynthese).toHaveBeenCalledWith(42, 3);
    });

    it('répond 404 pour un trajet inexistant ou d’un autre compte', async () => {
      trajets.trouverSynthese.mockResolvedValue(undefined);

      const reponse = await lire('3').expect(404);
      expect(reponse.body).toEqual({ code: 'NOT_FOUND', message: 'Trajet introuvable.' });
    });

    it('refuse un identifiant invalide (400) et exige un jeton (401)', async () => {
      await lire('abc').expect(400);
      await request(app.getHttpServer()).get('/api/carto/trajets/3/synthese').expect(401);
    });
  });
});
