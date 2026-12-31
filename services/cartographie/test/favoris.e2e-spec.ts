import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { TypeLieu } from '@prisma/client';
import { createHmac } from 'crypto';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';
import { FavorisRepository } from '../src/favoris/favoris.repository';
import { LieuxRepository } from '../src/lieux/lieux.repository';

// Secret réellement chargé par l'application (.env en local, valeur factice en CI)
let SECRET = 'secret-de-test';

// Jeton HS256 au format de ceux émis par le service users
function jeton(compteId = 7): string {
  const encoder = (objet: object) => Buffer.from(JSON.stringify(objet)).toString('base64url');
  const maintenant = Math.floor(Date.now() / 1000);
  const contenu = { sub: String(compteId), sid: 1, nature: 'UTILISATEUR', droits: [], langue: 'FR', iat: maintenant, exp: maintenant + 300 };
  const corps = `${encoder({ alg: 'HS256', typ: 'JWT' })}.${encoder(contenu)}`;
  return `${corps}.${createHmac('sha256', SECRET).update(corps).digest('base64url')}`;
}

const TOTAL_MVAN = { id: 1890, nom: 'Total Mvan', type: TypeLieu.STATION_SERVICE, position: { lat: 3.8284, lng: 11.5179 }, adresse: 'Yaoundé' };
const DATE = new Date('2026-12-30T21:00:00.000Z');

describe('/api/carto/favoris (e2e)', () => {
  let app: INestApplication;
  const favoris = { lister: jest.fn(), trouverConflit: jest.fn(), creer: jest.fn(), supprimer: jest.fn() };
  const lieux = { trouverParId: jest.fn(), trouverParIds: jest.fn() };

  beforeAll(async () => {
    process.env.JWT_SECRET = SECRET;
    process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/lightway_carto';

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(FavorisRepository)
      .useValue(favoris)
      .overrideProvider(LieuxRepository)
      .useValue(lieux)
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

  it('exige un jeton sur les trois routes', async () => {
    await request(app.getHttpServer()).get('/api/carto/favoris').expect(401);
    await request(app.getHttpServer()).post('/api/carto/favoris').send({ nom: 'Maison', idLieu: 1 }).expect(401);
    await request(app.getHttpServer()).delete('/api/carto/favoris/1').expect(401);
  });

  it('GET liste les favoris du compte du jeton', async () => {
    favoris.lister.mockResolvedValue([{ id: 1, compteId: 42, nom: 'Maison', lieuId: 1890, dateCreation: DATE }]);
    lieux.trouverParIds.mockResolvedValue([TOTAL_MVAN]);

    const reponse = await request(app.getHttpServer()).get('/api/carto/favoris').set('Authorization', `Bearer ${jeton(42)}`).expect(200);

    expect(favoris.lister).toHaveBeenCalledWith(42);
    expect(reponse.body).toEqual({
      favoris: [{ id: 1, nom: 'Maison', lieu: TOTAL_MVAN, dateCreation: '2026-12-30T21:00:00.000Z' }],
    });
  });

  it('POST crée le favori (201), nom nettoyé', async () => {
    lieux.trouverParId.mockResolvedValue(TOTAL_MVAN);
    favoris.trouverConflit.mockResolvedValue(null);
    favoris.creer.mockResolvedValue({ id: 5, compteId: 7, nom: 'Ma maison', lieuId: 1890, dateCreation: DATE });

    const reponse = await request(app.getHttpServer())
      .post('/api/carto/favoris')
      .set('Authorization', `Bearer ${jeton(7)}`)
      .send({ nom: '  Ma   maison ', idLieu: 1890 })
      .expect(201);

    expect(favoris.creer).toHaveBeenCalledWith(7, 'Ma maison', 1890);
    expect(reponse.body).toEqual({ id: 5, nom: 'Ma maison', lieu: TOTAL_MVAN, dateCreation: '2026-12-30T21:00:00.000Z' });
  });

  it.each([
    ['nom vide', { nom: '   ', idLieu: 1890 }, 'nom'],
    ['nom trop long', { nom: 'x'.repeat(51), idLieu: 1890 }, 'nom'],
    ['idLieu en texte', { nom: 'Maison', idLieu: '1890' }, 'idLieu'],
    ['idLieu absent', { nom: 'Maison' }, 'idLieu'],
    ['compteId imposé dans le corps', { nom: 'Maison', idLieu: 1890, compteId: 8 }, 'compteId'],
  ])('POST refuse %s (400)', async (_cas, corps, champ) => {
    const reponse = await request(app.getHttpServer())
      .post('/api/carto/favoris')
      .set('Authorization', `Bearer ${jeton()}`)
      .send(corps)
      .expect(400);

    expect(reponse.body.code).toBe('VALIDATION_ERROR');
    expect(reponse.body.details.map((detail: { champ: string }) => detail.champ)).toContain(champ);
    expect(favoris.creer).not.toHaveBeenCalled();
  });

  it('POST répond 409 sur un doublon et 404 sur un lieu inconnu', async () => {
    lieux.trouverParId.mockResolvedValueOnce(TOTAL_MVAN).mockResolvedValueOnce(null);
    favoris.trouverConflit.mockResolvedValue({ id: 1, compteId: 7, nom: 'Maison', lieuId: 1890, dateCreation: DATE });
    const envoyer = () => request(app.getHttpServer()).post('/api/carto/favoris').set('Authorization', `Bearer ${jeton()}`);

    const doublon = await envoyer().send({ nom: 'Autre', idLieu: 1890 }).expect(409);
    expect(doublon.body).toEqual({ code: 'CONFLICT', message: 'Ce lieu est déjà dans vos favoris.' });
    await envoyer().send({ nom: 'Autre', idLieu: 2 }).expect(404);
  });

  it('DELETE supprime (204, sans corps) ou répond 404', async () => {
    favoris.supprimer.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    const supprimer = () => request(app.getHttpServer()).delete('/api/carto/favoris/5').set('Authorization', `Bearer ${jeton(7)}`);

    const reponse = await supprimer().expect(204);
    expect(reponse.text).toBe('');
    expect(favoris.supprimer).toHaveBeenCalledWith(7, 5);
    await supprimer().expect(404);
  });

  it.each(['abc', '0', '-3', '1.5', '99999999999'])('DELETE refuse l’identifiant « %s » (400)', async (id) => {
    await request(app.getHttpServer()).delete(`/api/carto/favoris/${id}`).set('Authorization', `Bearer ${jeton()}`).expect(400);
    expect(favoris.supprimer).not.toHaveBeenCalled();
  });
});
