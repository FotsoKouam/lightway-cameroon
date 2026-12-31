import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TypeLieu } from '@prisma/client';
import { createHmac } from 'crypto';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';
import { Geocodeur } from '../src/integration/geocodage/geocodeur';
import { LieuxRepository } from '../src/lieux/lieux.repository';

// Secret réellement chargé par l'application (.env en local, valeur factice en CI)
let SECRET = 'secret-de-test';

// Jeton HS256 au format de ceux émis par le service users
function jeton(secret = SECRET): string {
  const encoder = (objet: object) => Buffer.from(JSON.stringify(objet)).toString('base64url');
  const maintenant = Math.floor(Date.now() / 1000);
  const corps = `${encoder({ alg: 'HS256', typ: 'JWT' })}.${encoder({ sub: '7', sid: 's1', nature: 'USAGER', droits: [], langue: 'fr', iat: maintenant, exp: maintenant + 300 })}`;
  return `${corps}.${createHmac('sha256', secret).update(corps).digest('base64url')}`;
}

describe('GET /api/carto/lieux (e2e)', () => {
  let app: INestApplication;
  const depot = { rechercher: jest.fn(), enregistrerGeocodes: jest.fn() };
  const geocodeur = { rechercher: jest.fn() };

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/lightway_carto';

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(LieuxRepository)
      .useValue(depot)
      .overrideProvider(Geocodeur)
      .useValue(geocodeur)
      .compile();
    SECRET = module.get(ConfigService).getOrThrow<string>('JWT_SECRET');
    app = module.createNestApplication();
    configurerApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => jest.clearAllMocks());

  it('exige un jeton valide', async () => {
    await request(app.getHttpServer()).get('/api/carto/lieux?q=mvan').expect(401);
    await request(app.getHttpServer())
      .get('/api/carto/lieux?q=mvan')
      .set('Authorization', `Bearer ${jeton('autre-secret')}`)
      .expect(401);
  });

  it.each([
    ['q trop court', 'q=ab', 'q'],
    ['lat sans lng', 'q=mvan&lat=3.8', 'lng'],
    ['lng hors limites', 'q=mvan&lat=3.8&lng=200', 'lng'],
    ['limite trop grande', 'q=mvan&limite=21', 'limite'],
    ['limite non entière', 'q=mvan&limite=2.5', 'limite'],
    ['paramètre inconnu', 'q=mvan&rayon=5', 'rayon'],
  ])('refuse %s (400 VALIDATION_ERROR)', async (_cas, parametres, champ) => {
    const reponse = await request(app.getHttpServer())
      .get(`/api/carto/lieux?${parametres}`)
      .set('Authorization', `Bearer ${jeton()}`)
      .expect(400);

    expect(reponse.body.code).toBe('VALIDATION_ERROR');
    expect(reponse.body.details.map((detail: { champ: string }) => detail.champ)).toContain(champ);
  });

  it('renvoie les lieux trouvés, avec la distance, au format du contrat', async () => {
    depot.rechercher.mockResolvedValue(
      [1, 2, 3, 4, 5].map((id) => ({
        id,
        nom: id === 1 ? 'Total Mvan' : `Total ${id}`,
        type: TypeLieu.STATION_SERVICE,
        position: { lat: 3.8245, lng: 11.5213 },
        adresse: 'Yaoundé',
        pertinence: 0.9,
      })),
    );

    const reponse = await request(app.getHttpServer())
      .get('/api/carto/lieux?q=%20Total%20Mvan%20&lat=3.8226&lng=11.5163&limite=5')
      .set('Authorization', `Bearer ${jeton()}`)
      .expect(200);

    // Texte nettoyé, nombres convertis
    expect(depot.rechercher).toHaveBeenCalledWith('Total Mvan', 5, { lat: 3.8226, lng: 11.5163 });
    expect(reponse.body.resultats).toHaveLength(5);
    expect(reponse.body.resultats[0]).toEqual({
      id: 1,
      nom: 'Total Mvan',
      type: 'STATION_SERVICE',
      position: { lat: 3.8245, lng: 11.5213 },
      adresse: 'Yaoundé',
      distanceMetres: expect.any(Number),
    });
    expect(geocodeur.rechercher).not.toHaveBeenCalled();
  });

  it('applique la limite par défaut (10) et répond sans distance sans position', async () => {
    depot.rechercher.mockResolvedValue([]);
    geocodeur.rechercher.mockResolvedValue([]);
    depot.enregistrerGeocodes.mockResolvedValue([]);

    const reponse = await request(app.getHttpServer())
      .get('/api/carto/lieux?q=introuvable')
      .set('Authorization', `Bearer ${jeton()}`)
      .expect(200);

    expect(reponse.body).toEqual({ resultats: [] });
    expect(depot.rechercher).toHaveBeenCalledWith('introuvable', 10, undefined);
  });
});
