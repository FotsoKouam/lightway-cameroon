import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { createHmac } from 'crypto';
import * as request from 'supertest';
import { gunzipSync } from 'zlib';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';
import { compresser, construirePaquet, sha256 } from '../src/horsligne/construction-paquet';
import { HorsligneRepository } from '../src/horsligne/horsligne.repository';

let SECRET = 'secret-de-test';

function jeton(compte = 7): string {
  const encoder = (objet: object) => Buffer.from(JSON.stringify(objet)).toString('base64url');
  const maintenant = Math.floor(Date.now() / 1000);
  const corps = `${encoder({ alg: 'HS256', typ: 'JWT' })}.${encoder({ sub: String(compte), sid: 's1', nature: 'USAGER', droits: [], langue: 'fr', iat: maintenant, exp: maintenant + 300 })}`;
  return `${corps}.${createHmac('sha256', SECRET).update(corps).digest('base64url')}`;
}

const ZONE = { id: 2, code: 'centre', nom: 'Centre', bbox: { ouest: 10.4, sud: 3, est: 13.2, nord: 6.3 } };
const LIEUX = Array.from({ length: 300 }, (_, i) => ({
  id: i + 1,
  nom: `Lieu ${i + 1}`,
  type: 'HOTEL' as const,
  position: { lat: 3.8, lng: 11.5 },
  adresse: null,
  importance: 0,
}));
const CONTENU = compresser(
  construirePaquet(
    ZONE,
    3,
    { lieux: LIEUX, pointsRoutiers: [], zonesDangereuses: [] },
    new Date('2026-12-31T00:00:00Z'),
  ),
);
const ETAG = `"${sha256(CONTENU)}"`;
const META = {
  version: 3,
  taille: CONTENU.length,
  empreinte: sha256(CONTENU),
  empreinteDonnees: 'x',
  dateGeneration: new Date('2026-12-31T00:00:00Z'),
  nombreLieux: 300,
  nombrePoints: 0,
  nombreZones: 0,
};

describe('Hors connexion /api/carto/zones-horsligne (e2e)', () => {
  let app: INestApplication;
  const depot = {
    listerZones: jest.fn(),
    trouverZone: jest.fn(),
    derniereVersion: jest.fn(),
    lireVersion: jest.fn(),
  };

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/lightway_carto';
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(HorsligneRepository)
      .useValue(depot)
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
    depot.listerZones.mockResolvedValue([{ ...ZONE, paquet: META }]);
    depot.trouverZone.mockImplementation(async (id: number) => (id === 2 ? ZONE : null));
    depot.derniereVersion.mockResolvedValue(META);
    depot.lireVersion.mockImplementation(async (_zone: number, version: number) =>
      version === 3 ? { version: 3, contenu: CONTENU, empreinte: META.empreinte } : null,
    );
  });

  const telecharger = (chemin = '/api/carto/zones-horsligne/2/paquet', compte = 7) =>
    request(app.getHttpServer())
      .get(chemin)
      .set('Authorization', `Bearer ${jeton(compte)}`)
      .buffer(true)
      .parse((reponse, fini) => {
        const morceaux: Buffer[] = [];
        reponse.on('data', (morceau: Buffer) => morceaux.push(morceau));
        reponse.on('end', () => fini(null, Buffer.concat(morceaux)));
      });

  it('exige un jeton', async () => {
    await request(app.getHttpServer()).get('/api/carto/zones-horsligne').expect(401);
    await request(app.getHttpServer()).get('/api/carto/zones-horsligne/2/paquet').expect(401);
  });

  it('liste les zones et leur dernière version', async () => {
    const reponse = await request(app.getHttpServer())
      .get('/api/carto/zones-horsligne')
      .set('Authorization', `Bearer ${jeton()}`)
      .expect(200);

    expect(reponse.body).toEqual({
      zones: [
        {
          ...ZONE,
          paquet: {
            version: 3,
            taille: CONTENU.length,
            empreinte: META.empreinte,
            dateGeneration: '2026-12-31T00:00:00.000Z',
            nombreLieux: 300,
            nombrePoints: 0,
            nombreZones: 0,
          },
        },
      ],
    });
  });

  it('sert le paquet complet en gzip, avec ETag et Accept-Ranges', async () => {
    const reponse = await telecharger().expect(200);

    expect(reponse.headers).toMatchObject({
      'content-type': 'application/gzip',
      'content-disposition': 'attachment; filename="lightway-centre-v3.json.gz"',
      'content-length': String(CONTENU.length),
      etag: ETAG,
      'accept-ranges': 'bytes',
      'cache-control': 'private, no-cache',
      'x-paquet-type': 'complet',
      'x-paquet-version': '3',
    });
    expect(JSON.parse(gunzipSync(reponse.body).toString())).toMatchObject({ type: 'complet', version: 3 });
  });

  it('répond 304 si le mobile a déjà ce fichier', async () => {
    await telecharger().set('If-None-Match', ETAG).expect(304);
    await telecharger().set('If-None-Match', '"autre"').expect(200);
  });

  it('reprend un téléchargement interrompu (Range, 206)', async () => {
    const debut = await telecharger().set('Range', 'bytes=0-99').expect(206);
    const suite = await telecharger().set('Range', 'bytes=100-').set('If-Range', ETAG).expect(206);

    expect(debut.headers['content-range']).toBe(`bytes 0-99/${CONTENU.length}`);
    expect(debut.headers['content-length']).toBe('100');
    expect(suite.headers['content-range']).toBe(`bytes 100-${CONTENU.length - 1}/${CONTENU.length}`);
    expect(Buffer.concat([debut.body, suite.body]).equals(CONTENU)).toBe(true);
  });

  it('renvoie tout le fichier si If-Range ne correspond plus (nouvelle version)', async () => {
    const reponse = await telecharger().set('Range', 'bytes=100-').set('If-Range', '"ancienne"').expect(200);
    expect(reponse.body.equals(CONTENU)).toBe(true);
  });

  it('416 si la plage dépasse le fichier', async () => {
    const reponse = await request(app.getHttpServer())
      .get('/api/carto/zones-horsligne/2/paquet')
      .set('Authorization', `Bearer ${jeton()}`)
      .set('Range', `bytes=${CONTENU.length}-`)
      .expect(416);

    expect(reponse.headers['content-range']).toBe(`bytes */${CONTENU.length}`);
    expect(reponse.body).toEqual({ code: 'VALIDATION_ERROR', message: expect.any(String) });
  });

  it('sert le différentiel avec ?version=, ou le complet si la version est inconnue', async () => {
    const aJour = await telecharger('/api/carto/zones-horsligne/2/paquet?version=3').expect(200);
    expect(aJour.headers['x-paquet-type']).toBe('differentiel');
    expect(aJour.headers['content-disposition']).toContain('lightway-centre-v3-v3.json.gz');
    expect(JSON.parse(gunzipSync(aJour.body).toString())).toMatchObject({
      type: 'differentiel',
      depuisVersion: 3,
      lieux: { ajoutes: [], supprimes: [] },
    });

    const inconnue = await telecharger('/api/carto/zones-horsligne/2/paquet?version=1').expect(200);
    expect(inconnue.headers['x-paquet-type']).toBe('complet');
  });

  it.each([
    '/api/carto/zones-horsligne/abc/paquet',
    '/api/carto/zones-horsligne/2/paquet?version=0',
    '/api/carto/zones-horsligne/2/paquet?version=x',
  ])('400 VALIDATION_ERROR pour %s', async (chemin) => {
    const reponse = await request(app.getHttpServer())
      .get(chemin)
      .set('Authorization', `Bearer ${jeton()}`)
      .expect(400);
    expect(reponse.body.code).toBe('VALIDATION_ERROR');
  });

  it('404 pour une zone inconnue', async () => {
    const reponse = await request(app.getHttpServer())
      .get('/api/carto/zones-horsligne/99/paquet')
      .set('Authorization', `Bearer ${jeton()}`)
      .expect(404);
    expect(reponse.body).toEqual({ code: 'NOT_FOUND', message: 'Zone hors ligne introuvable' });
  });

  it('limite les téléchargements à 30 par minute et par compte', async () => {
    for (let i = 0; i < 30; i++) await telecharger(undefined, 55).set('If-None-Match', ETAG).expect(304);

    const reponse = await request(app.getHttpServer())
      .get('/api/carto/zones-horsligne/2/paquet')
      .set('Authorization', `Bearer ${jeton(55)}`)
      .expect(429);
    expect(reponse.body.code).toBe('TOO_MANY_REQUESTS');
  });
});
