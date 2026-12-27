import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { createServer, IncomingHttpHeaders, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import request from 'supertest';
import { AppModule } from '../src/app.module';

const SECRET = 'secret-de-test';

interface RequeteRecue {
  service: string;
  methode?: string;
  url?: string;
  entetes: IncomingHttpHeaders;
  corps: string;
}

describe('Passerelle (e2e)', () => {
  let app: INestApplication;
  let serviceUsers: Server;
  let serviceCarto: Server;
  let recues: RequeteRecue[];

  // Faux microservice : enregistre chaque requête reçue et répond { service, url }
  async function demarrerFauxService(nom: string): Promise<{ serveur: Server; url: string }> {
    const serveur = createServer((req, res) => {
      let corps = '';
      req.on('data', (morceau) => (corps += morceau));
      req.on('end', () => {
        recues.push({ service: nom, methode: req.method, url: req.url, entetes: req.headers, corps });
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Access-Control-Allow-Origin', '*');
        res.end(JSON.stringify({ service: nom, url: req.url }));
      });
    });
    await new Promise<void>((ok) => serveur.listen(0, '127.0.0.1', ok));
    const { port } = serveur.address() as AddressInfo;
    return { serveur, url: `http://127.0.0.1:${port}` };
  }

  beforeAll(async () => {
    const users = await demarrerFauxService('users');
    const carto = await demarrerFauxService('carto');
    serviceUsers = users.serveur;
    serviceCarto = carto.serveur;

    process.env.USERS_SERVICE_URL = users.url;
    process.env.CARTO_SERVICE_URL = carto.url;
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
    await new Promise((ok) => serviceCarto.close(ok));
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
    expect(reponse.body).toEqual({ statut: 'ok', services: { users: 'ok', carto: 'ok' } });
  });

  it('transmet /api/carto/* au service cartographie avec un jeton valide', async () => {
    const jeton = jetonValide();
    const reponse = await request(app.getHttpServer())
      .get('/api/carto/points?bbox=11.4,3.8,11.6,3.95')
      .set('Authorization', `Bearer ${jeton}`)
      .expect(200);

    expect(reponse.body).toEqual({ service: 'carto', url: '/api/carto/points?bbox=11.4,3.8,11.6,3.95' });
    expect(recues).toHaveLength(1);
    expect(recues[0]).toMatchObject({ service: 'carto', methode: 'GET' });
    expect(recues[0].entetes.authorization).toBe(`Bearer ${jeton}`);
  });

  it('refuse /api/carto/* sans jeton ou avec un jeton mal signé', async () => {
    const faux = new JwtService({ secret: 'autre' }).sign({ sub: '1' });
    const sansJeton = await request(app.getHttpServer()).get('/api/carto/health').expect(401);
    await request(app.getHttpServer()).get('/api/carto/health').set('Authorization', `Bearer ${faux}`).expect(401);

    expect(sansJeton.body.code).toBe('UNAUTHENTICATED');
    expect(recues).toHaveLength(0);
  });

  it('continue de router les routes users vers users', async () => {
    await request(app.getHttpServer()).post('/api/auth/login').send({}).expect(200);
    await request(app.getHttpServer()).get('/api/profil').set('Authorization', `Bearer ${jetonValide()}`).expect(200);
    expect(recues.map((r) => r.service)).toEqual(['users', 'users']);
  });

  it('ne confond pas /api/carto avec un préfixe voisin', async () => {
    await request(app.getHttpServer()).get('/api/cartographie').set('Authorization', `Bearer ${jetonValide()}`).expect(404);
    expect(recues).toHaveLength(0);
  });
});
