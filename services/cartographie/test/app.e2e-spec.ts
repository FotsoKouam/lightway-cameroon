import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';

describe('Service cartographie (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // Valeurs factices : aucune base ni secret réel n'est nécessaire pour ces tests
    process.env.JWT_SECRET = 'secret-de-test';
    process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/lightway_carto';

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    app = module.createNestApplication();
    configurerApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/carto/health répond { status: "ok" }', async () => {
    const reponse = await request(app.getHttpServer()).get('/api/carto/health').expect(200);
    expect(reponse.body).toEqual({ status: 'ok' });
  });

  it('garde /health (tests directs) et /api/health (sonde de la passerelle)', async () => {
    await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' });
    await request(app.getHttpServer()).get('/api/health').expect(200, { status: 'ok' });
  });

  it('place les autres routes sous /api/carto, au format d’erreur commun', async () => {
    const reponse = await request(app.getHttpServer()).get('/api/carto/inconnu').expect(404);
    expect(reponse.body).toEqual({ code: 'NOT_FOUND', message: 'Cannot GET /api/carto/inconnu' });
  });
});
