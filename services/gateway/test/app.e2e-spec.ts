import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createServer, IncomingHttpHeaders, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { AppModule } from '../src/app.module';

const SECRET = 'secret-de-test';

interface RequeteRecue {
  methode?: string;
  url?: string;
  entetes: IncomingHttpHeaders;
  corps: string;
}

describe('Passerelle (e2e)', () => {
  let app: INestApplication;
  let serviceUsers: Server;
  let recues: RequeteRecue[];

  beforeAll(async () => {
    serviceUsers = createServer((req, res) => {
      let corps = '';
      req.on('data', (morceau) => (corps += morceau));
      req.on('end', () => {
        recues.push({ methode: req.method, url: req.url, entetes: req.headers, corps });
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.end(JSON.stringify({ service: 'users', url: req.url }));
      });
    });
    await new Promise<void>((ok) => serviceUsers.listen(0, '127.0.0.1', ok));
    const { port } = serviceUsers.address() as AddressInfo;

    process.env.USERS_SERVICE_URL = `http://127.0.0.1:${port}`;
    process.env.JWT_SECRET = SECRET;

    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication({ bodyParser: false });
    await app.init();
  });

  beforeEach(() => {
    recues = [];
  });

  afterAll(async () => {
    await app.close();
    await new Promise((ok) => serviceUsers.close(ok));
  });

  const jetonValide = () => new JwtService({ secret: SECRET }).sign({ sub: '1', sid: 1 });

  it('transmet une route publique avec son corps', async () => {
    const reponse = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ identifiant: '+237699000000', motDePasse: 'x' })
      .expect(200);

    expect(reponse.body).toEqual({ service: 'users', url: '/api/auth/login' });
    expect(JSON.parse(recues[0].corps)).toEqual({ identifiant: '+237699000000', motDePasse: 'x' });
    expect(recues[0].entetes['x-request-id']).toBe(reponse.headers['x-request-id']);
    expect(reponse.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('refuse une route protégée sans jeton', async () => {
    const reponse = await request(app.getHttpServer()).get('/api/profil').expect(401);
    expect(reponse.body.code).toBe('UNAUTHENTICATED');
    expect(recues).toHaveLength(0);
  });

  it('refuse un jeton mal signé', async () => {
    const faux = new JwtService({ secret: 'autre' }).sign({ sub: '1' });
    await request(app.getHttpServer()).get('/api/profil').set('Authorization', `Bearer ${faux}`).expect(401);
    expect(recues).toHaveLength(0);
  });

  it('transmet une route protégée avec un jeton valide', async () => {
    const jeton = jetonValide();
    await request(app.getHttpServer())
      .patch('/api/admin/comptes/abc/statut')
      .set('Authorization', `Bearer ${jeton}`)
      .send({ statut: 'BLOQUE' })
      .expect(200);

    expect(recues[0]).toMatchObject({ methode: 'PATCH', url: '/api/admin/comptes/abc/statut' });
    expect(recues[0].entetes.authorization).toBe(`Bearer ${jeton}`);
  });

  it("répond 404 pour une route inconnue ou interne sans appeler de service", async () => {
    await request(app.getHttpServer()).get('/api/inconnu').expect(404);
    await request(app.getHttpServer()).get('/api/internal/comptes/1').expect(404);
    expect(recues).toHaveLength(0);
  });

  it("indique l'état des services", async () => {
    const reponse = await request(app.getHttpServer()).get('/api/health').expect(200);
    expect(reponse.body).toEqual({ statut: 'ok', services: { users: 'ok' } });
  });
});
