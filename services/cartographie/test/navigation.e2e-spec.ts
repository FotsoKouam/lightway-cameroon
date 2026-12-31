import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { StatutTrajet, TypeLieu } from '@prisma/client';
import { createHmac } from 'crypto';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';
import { FournisseurItineraire } from '../src/integration/itineraire/fournisseur-itineraire';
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

const DOUALA = { id: 4901, nom: 'Douala', type: TypeLieu.VILLE, position: { lat: 4.0429, lng: 9.7062 }, adresse: null };
const TRAJET = {
  id: 3,
  compteId: 7,
  lieuDestinationId: DOUALA.id,
  statut: StatutTrajet.EN_COURS,
  depart: { lat: 3.8667, lng: 11.5167 },
  distanceMetres: 239580,
  dureeEstimeeSecondes: 10385,
  geometrie: { type: 'LineString', coordinates: [[11.5167, 3.8667], [9.7062, 4.0429]] },
  instructions: [],
  synthese: null,
  nbRecalculs: 0,
  distanceParcourueMetres: null,
  dateCreation: new Date('2026-12-30T21:00:00.000Z'),
  dateDebut: new Date('2026-12-30T21:05:00.000Z'),
  dateFin: null,
};

describe('Navigation : /api/carto/trajets/:id (e2e)', () => {
  let app: INestApplication;
  const trajets = { trouver: jest.fn(), trouverStatut: jest.fn(), changerStatut: jest.fn(), remplacerItineraire: jest.fn() };
  const lieux = { trouverParId: jest.fn() };
  const itineraires = { calculerItineraire: jest.fn() };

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
    trajets.trouver.mockResolvedValue(TRAJET);
    trajets.changerStatut.mockResolvedValue(true);
    trajets.remplacerItineraire.mockResolvedValue(true);
    lieux.trouverParId.mockResolvedValue(DOUALA);
  });

  const auth = (requete: request.Test, compteId = 7) => requete.set('Authorization', `Bearer ${jeton(compteId)}`);

  it('exige un jeton sur les trois routes', async () => {
    await request(app.getHttpServer()).post('/api/carto/trajets/3/demarrer').expect(401);
    await request(app.getHttpServer()).post('/api/carto/trajets/3/recalcul').send({}).expect(401);
    await request(app.getHttpServer()).patch('/api/carto/trajets/3').send({ statut: 'TERMINE' }).expect(401);
  });

  it('POST demarrer répond 200 (et non 201) avec le trajet du compte', async () => {
    const reponse = await auth(request(app.getHttpServer()).post('/api/carto/trajets/3/demarrer'), 42).expect(200);

    expect(trajets.changerStatut).toHaveBeenCalledWith(42, 3, 'PREPARE', 'EN_COURS', { dateDebut: expect.any(Date) });
    expect(reponse.body).toMatchObject({ id: 3, statut: 'EN_COURS', destination: DOUALA, dateDebut: '2026-12-30T21:05:00.000Z' });
    expect(reponse.body).not.toHaveProperty('compteId');
  });

  it('POST demarrer répond 409 si le trajet n’est pas PREPARE', async () => {
    trajets.changerStatut.mockResolvedValue(false);
    trajets.trouverStatut.mockResolvedValue(StatutTrajet.TERMINE);

    const reponse = await auth(request(app.getHttpServer()).post('/api/carto/trajets/3/demarrer')).expect(409);
    expect(reponse.body.code).toBe('CONFLICT');
  });

  it('POST recalcul répond 200 avec le nouvel itinéraire', async () => {
    itineraires.calculerItineraire.mockResolvedValue({
      geometrie: TRAJET.geometrie,
      distanceMetres: 221200,
      dureeSecondes: 9600,
      etapes: [{ typeManoeuvre: 'DEPART', position: { lat: 3.78, lng: 11.38 }, nomRoute: 'N3', sortieRondPoint: null, distanceMetres: 221200, dureeSecondes: 9600 }],
    });

    await auth(request(app.getHttpServer()).post('/api/carto/trajets/3/recalcul'))
      .send({ position: { lat: 3.7836, lng: 11.3836 }, cap: 245 })
      .expect(200);

    expect(itineraires.calculerItineraire).toHaveBeenCalledWith({ depart: { lat: 3.7836, lng: 11.3836 }, arrivee: DOUALA.position, capDepart: 245 });
    expect(trajets.remplacerItineraire).toHaveBeenCalledWith(7, 3, expect.objectContaining({ distanceMetres: 221200 }));
  });

  it.each([
    ['sans cap', { position: { lat: 3.78, lng: 11.38 } }, 'cap'],
    ['sans position', { cap: 245 }, 'position'],
    ['hors du Cameroun', { position: { lat: 48.85, lng: 2.35 }, cap: 0 }, 'position.lat'],
  ])('POST recalcul refuse un corps %s (400)', async (_cas, corps, champ) => {
    const reponse = await auth(request(app.getHttpServer()).post('/api/carto/trajets/3/recalcul')).send(corps).expect(400);

    expect(reponse.body.details.map((d: { champ: string }) => d.champ)).toContain(champ);
    expect(itineraires.calculerItineraire).not.toHaveBeenCalled();
  });

  it('PATCH termine le trajet (200)', async () => {
    await auth(request(app.getHttpServer()).patch('/api/carto/trajets/3')).send({ statut: 'TERMINE', distanceParcourueMetres: 238900 }).expect(200);

    expect(trajets.changerStatut).toHaveBeenCalledWith(7, 3, 'EN_COURS', 'TERMINE', expect.objectContaining({ distanceParcourueMetres: 238900 }));
  });

  it.each([
    ['un statut PREPARE', { statut: 'PREPARE' }, 'statut'],
    ['un statut EN_COURS', { statut: 'EN_COURS' }, 'statut'],
    ['sans statut', {}, 'statut'],
    ['une distance négative', { statut: 'TERMINE', distanceParcourueMetres: -1 }, 'distanceParcourueMetres'],
  ])('PATCH refuse %s (400)', async (_cas, corps, champ) => {
    const reponse = await auth(request(app.getHttpServer()).patch('/api/carto/trajets/3')).send(corps).expect(400);

    expect(reponse.body.details.map((d: { champ: string }) => d.champ)).toContain(champ);
    expect(trajets.changerStatut).not.toHaveBeenCalled();
  });

  it('répond 404 pour le trajet d’un autre compte', async () => {
    trajets.changerStatut.mockResolvedValue(false);
    trajets.trouverStatut.mockResolvedValue(null);

    await auth(request(app.getHttpServer()).patch('/api/carto/trajets/3'), 8).send({ statut: 'ABANDONNE' }).expect(404);
  });
});
