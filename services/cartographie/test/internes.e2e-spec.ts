import { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { configurerApplication } from '../src/app.setup';
import { PrismaService } from '../src/db/prisma.service';
import { DonneesInternes } from '../src/integration/interne/donnees-internes';

// Clé réellement chargée par l'application (.env en local), sinon celle-ci (CI)
let CLE = 'cle-interne-de-test-'.padEnd(40, 'x');

const POINT = {
  id: '42',
  position: { lat: 3.8245, lng: 11.5213 },
  cap: null,
  sens: 'DEUX_SENS',
  codeCategorie: 'PEAGE',
  niveauDanger: 'ELEVE',
  source: 'ADMINISTRATEUR',
  statut: 'ACTIF',
};

describe('Routes internes /api/internal (e2e)', () => {
  let app: INestApplication;
  const donnees = { pointsAlertables: jest.fn(), troncon: jest.fn(), zonesDangereuses: jest.fn() };

  beforeAll(async () => {
    process.env.DATABASE_URL = 'postgres://user:password@localhost:5432/lightway_carto';
    // Valeur factice : la stratégie JWT l'exige au démarrage (pas de .env en CI)
    process.env.JWT_SECRET = 'secret-de-test';
    // Utilisée par la garde seulement si le .env n'en fournit pas
    process.env.INTERNAL_API_KEY = CLE;

    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .overrideProvider(DonneesInternes)
      .useValue(donnees)
      .compile();
    CLE = module.get(ConfigService).getOrThrow<string>('INTERNAL_API_KEY');
    app = module.createNestApplication();
    configurerApplication(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    delete process.env.INTERNAL_API_KEY;
  });

  beforeEach(() => jest.clearAllMocks());

  const appel = (chemin: string, cle: string | null = CLE) => {
    const requete = request(app.getHttpServer()).get(chemin);
    return cle === null ? requete : requete.set('X-Service-Key', cle);
  };

  it.each(['/api/internal/points-routiers', '/api/internal/troncons/1', '/api/internal/zones-dangereuses?bbox=11,3,12,4'])(
    'refuse %s sans clé ou avec une mauvaise clé (401 UNAUTHENTICATED)',
    async (chemin) => {
      for (const cle of [null, 'mauvaise-cle']) {
        const reponse = await appel(chemin, cle).expect(401);
        expect(reponse.body.code).toBe('UNAUTHENTICATED');
      }
      expect(donnees.pointsAlertables).not.toHaveBeenCalled();
    },
  );

  it('n’accepte pas un jeton d’usager à la place de la clé', async () => {
    await request(app.getHttpServer())
      .get('/api/internal/points-routiers')
      .set('Authorization', 'Bearer x.y.z')
      .expect(401);
  });

  it('reste hors du préfixe /api/carto (que la passerelle transmet au public)', async () => {
    await appel('/api/carto/internal/points-routiers').expect(404);
    await appel('/api/carto/api/internal/points-routiers').expect(404);
  });

  describe('GET /api/internal/points-routiers', () => {
    it('renvoie les points actifs et l’heure de lecture, à reprendre comme « depuis »', async () => {
      donnees.pointsAlertables.mockResolvedValue([POINT]);
      const avant = Date.now();

      const reponse = await appel('/api/internal/points-routiers').expect(200);

      expect(reponse.body).toEqual({ points: [POINT], date: expect.any(String) });
      expect(Date.parse(reponse.body.date)).toBeGreaterThanOrEqual(avant - 1000);
      expect(donnees.pointsAlertables).toHaveBeenCalledWith({ bbox: undefined, depuis: undefined });
    });

    it('transmet le rectangle et la date de départ', async () => {
      donnees.pointsAlertables.mockResolvedValue([]);

      await appel('/api/internal/points-routiers?bbox=11.4,3.8,11.6,3.95&depuis=2026-12-30T19:00:00.000Z').expect(200);

      expect(donnees.pointsAlertables).toHaveBeenCalledWith({
        bbox: { ouest: 11.4, sud: 3.8, est: 11.6, nord: 3.95 },
        depuis: new Date('2026-12-30T19:00:00.000Z'),
      });
    });

    it.each([
      ['un bbox mal formé', 'bbox=11,3,12', 'bbox'],
      ['un bbox inversé', 'bbox=12,3,11,4', 'bbox'],
      ['une date invalide', 'depuis=hier', 'depuis'],
      ['un paramètre inconnu', 'rayon=5', 'rayon'],
    ])('refuse %s (400 VALIDATION_ERROR)', async (_cas, parametres, champ) => {
      const reponse = await appel(`/api/internal/points-routiers?${parametres}`).expect(400);

      expect(reponse.body.code).toBe('VALIDATION_ERROR');
      expect(reponse.body.details.map((d: { champ: string }) => d.champ)).toContain(champ);
    });
  });

  describe('GET /api/internal/troncons/:id', () => {
    it('renvoie le tronçon', async () => {
      const troncon = { id: 7, nom: 'N3', vitesseMaxKmh: 90, geometrie: { type: 'LineString', coordinates: [[11.5, 3.8], [11.6, 3.9]] } };
      donnees.troncon.mockResolvedValue(troncon);

      const reponse = await appel('/api/internal/troncons/7').expect(200);

      expect(reponse.body).toEqual(troncon);
      expect(donnees.troncon).toHaveBeenCalledWith(7);
    });

    it('répond 404 NOT_FOUND pour un tronçon inconnu, 400 pour un id invalide', async () => {
      donnees.troncon.mockResolvedValue(null);

      expect((await appel('/api/internal/troncons/7').expect(404)).body.code).toBe('NOT_FOUND');
      expect((await appel('/api/internal/troncons/abc').expect(400)).body.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/internal/zones-dangereuses', () => {
    it('renvoie les zones du rectangle', async () => {
      donnees.zonesDangereuses.mockResolvedValue([{ id: '12' }]);

      const reponse = await appel('/api/internal/zones-dangereuses?bbox=11,3,12,4').expect(200);

      expect(reponse.body).toEqual({ zones: [{ id: '12' }] });
      expect(donnees.zonesDangereuses).toHaveBeenCalledWith({ ouest: 11, sud: 3, est: 12, nord: 4 });
    });

    it('exige le bbox (400 VALIDATION_ERROR)', async () => {
      const reponse = await appel('/api/internal/zones-dangereuses').expect(400);

      expect(reponse.body.details.map((d: { champ: string }) => d.champ)).toContain('bbox');
    });
  });

  it('garde les routes de santé et le préfixe des routes publiques', async () => {
    await request(app.getHttpServer()).get('/health').expect(200);
    await request(app.getHttpServer()).get('/api/carto/lieux?q=mvan').expect(401);
  });
});
