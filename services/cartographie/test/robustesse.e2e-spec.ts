import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { createHmac } from 'crypto';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';
import { FavorisRepository } from '../src/favoris/favoris.repository';
import { FournisseurItineraire } from '../src/integration/itineraire/fournisseur-itineraire';

let SECRET = 'secret-de-test';

function jeton(compteId = 7): string {
  const encoder = (objet: object) => Buffer.from(JSON.stringify(objet)).toString('base64url');
  const maintenant = Math.floor(Date.now() / 1000);
  const contenu = { sub: String(compteId), sid: 1, nature: 'CONDUCTEUR', droits: [], langue: 'FR', iat: maintenant, exp: maintenant + 300 };
  const corps = `${encoder({ alg: 'HS256', typ: 'JWT' })}.${encoder(contenu)}`;
  return `${corps}.${createHmac('sha256', SECRET).update(corps).digest('base64url')}`;
}

// Identifiant de requête, base indisponible, taille des corps, disponibilité (étape 16)
describe('Robustesse (e2e)', () => {
  let app: INestApplication;
  const prisma = { $queryRaw: jest.fn() };
  const favoris = { lister: jest.fn() };
  const itineraires = { calculerItineraire: jest.fn(), estDisponible: jest.fn() };

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/lightway_carto';
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideProvider(FavorisRepository)
      .useValue(favoris)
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
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);
    itineraires.estDisponible.mockResolvedValue(true);
  });

  describe('X-Request-Id', () => {
    it('reprend un identifiant valide transmis par la passerelle', async () => {
      const reponse = await request(app.getHttpServer()).get('/health').set('X-Request-Id', 'abc-123.def_4').expect(200);
      expect(reponse.headers['x-request-id']).toBe('abc-123.def_4');
    });

    it('en crée un s’il manque ou s’il est invalide, y compris sur une erreur', async () => {
      const sans = await request(app.getHttpServer()).get('/api/carto/favoris').expect(401);
      expect(sans.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

      const invalide = await request(app.getHttpServer()).get('/health').set('X-Request-Id', 'a b<script>').expect(200);
      expect(invalide.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
    });
  });

  it('répond 503 SERVICE_UNAVAILABLE avec Retry-After quand la base est injoignable', async () => {
    favoris.lister.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError("Can't reach database server", { code: 'P1001', clientVersion: '5.22.0' }),
    );

    const reponse = await request(app.getHttpServer()).get('/api/carto/favoris').set('Authorization', `Bearer ${jeton()}`).expect(503);

    expect(reponse.body).toEqual({ code: 'SERVICE_UNAVAILABLE', message: expect.any(String), retryAfterSeconds: 5 });
    expect(reponse.headers['retry-after']).toBe('5');
  });

  it('refuse un corps JSON de plus de 16 ko (413 VALIDATION_ERROR)', async () => {
    const reponse = await request(app.getHttpServer())
      .post('/api/carto/favoris')
      .set('Authorization', `Bearer ${jeton()}`)
      .send({ nom: 'x'.repeat(20_000), idLieu: 1 })
      .expect(413);

    expect(reponse.body.code).toBe('VALIDATION_ERROR');
  });

  it('refuse un JSON mal formé (400 VALIDATION_ERROR)', async () => {
    const reponse = await request(app.getHttpServer())
      .post('/api/carto/favoris')
      .set('Authorization', `Bearer ${jeton()}`)
      .set('Content-Type', 'application/json')
      .send('{"nom": ')
      .expect(400);

    // NestJS convertit lui-même cette erreur en 400 (message technique de JSON.parse)
    expect(reponse.body).toEqual({ code: 'VALIDATION_ERROR', message: expect.any(String) });
  });

  it('ne renvoie qu’un message par champ invalide', async () => {
    const reponse = await request(app.getHttpServer())
      .post('/api/carto/favoris')
      .set('Authorization', `Bearer ${jeton()}`)
      .send({ nom: 'Maison', idLieu: 'abc' })
      .expect(400);

    expect(reponse.body.details.filter((d: { champ: string }) => d.champ === 'idLieu')).toHaveLength(1);
  });

  describe('GET /health/ready', () => {
    it('répond 200 « ok » quand tout répond, sans jeton sur le service', async () => {
      const reponse = await request(app.getHttpServer()).get('/health/ready').expect(200);

      // Redis : cache en mémoire pendant les tests, donc toujours disponible
      expect(reponse.body).toEqual({ status: 'ok', dependances: { base: 'ok', redis: 'ok', osrm: 'ok' } });
    });

    it('répond 200 « degrade » sans OSRM', async () => {
      itineraires.estDisponible.mockResolvedValue(false);

      const reponse = await request(app.getHttpServer()).get('/api/carto/health/ready').expect(200);
      expect(reponse.body).toMatchObject({ status: 'degrade', dependances: { osrm: 'indisponible' } });
    });

    it('répond 503 « indisponible » sans la base', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('P1001'));

      const reponse = await request(app.getHttpServer()).get('/health/ready').expect(503);
      expect(reponse.body).toMatchObject({ status: 'indisponible', dependances: { base: 'indisponible' } });
    });
  });
});
