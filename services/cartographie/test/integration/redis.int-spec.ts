import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { RedisCache } from '../../src/integration/cache/redis.cache';
import { GestionnaireEvenementsRecus } from '../../src/integration/evenements/gestionnaire-evenements-recus';
import { cleIdempotence, RecepteurEvenements } from '../../src/integration/evenements/recepteur-evenements';
import { RedisPublicateurEvenements } from '../../src/integration/evenements/redis.publicateur-evenements';
// eslint-disable-next-line @typescript-eslint/no-var-requires
const { urlRedisDeTest } = require('./base-de-test');

const URL_REDIS: string = urlRedisDeTest();
const config = (valeurs: Record<string, string> = {}) =>
  ({ get: (cle: string) => ({ REDIS_URL: URL_REDIS, NODE_ENV: 'integration', ...valeurs })[cle] }) as unknown as ConfigService;

const attendre = async (condition: () => boolean | Promise<boolean>, delaiMs = 3000) => {
  const fin = Date.now() + delaiMs;
  while (!(await condition())) {
    if (Date.now() > fin) throw new Error('Condition non remplie à temps');
    await new Promise((resoudre) => setTimeout(resoudre, 20));
  }
};

// Adaptateurs Redis (M9) sur un vrai Redis : commandes atomiques, publication, abonnement
describe('Adaptateurs Redis (Redis réel)', () => {
  let direct: Redis;
  let journaux: jest.SpyInstance[];

  beforeAll(async () => {
    direct = new Redis(URL_REDIS);
    await direct.flushdb();
  });

  afterAll(async () => {
    await direct.flushdb();
    direct.disconnect();
  });

  beforeEach(() => {
    journaux = (['log', 'warn', 'error', 'debug'] as const).map((niveau) =>
      jest.spyOn(Logger.prototype, niveau).mockImplementation(() => undefined),
    );
  });

  afterEach(() => journaux.forEach((espion) => espion.mockRestore()));

  describe('RedisCache', () => {
    let cache: RedisCache;

    beforeAll(async () => {
      cache = new RedisCache(config());
      await cache.onModuleInit();
    });

    afterAll(() => cache.onModuleDestroy());

    it('écrit et relit du JSON avec une durée de vie', async () => {
      await cache.ecrire('essai:json', { a: 1, b: ['x'] }, 60);

      await expect(cache.lire('essai:json')).resolves.toEqual({ a: 1, b: ['x'] });
      await expect(direct.ttl('essai:json')).resolves.toBeGreaterThan(55);
      await expect(cache.lire('essai:absente')).resolves.toBeNull();
    });

    it('ne pose une clé absente qu’une fois, même pour des appels simultanés (SET NX)', async () => {
      const resultats = await Promise.all(Array.from({ length: 10 }, () => cache.ajouterSiAbsente('essai:nx', 1, 60)));

      expect(resultats.filter(Boolean)).toHaveLength(1);
      await cache.supprimer('essai:nx');
      await expect(cache.ajouterSiAbsente('essai:nx', 1, 60)).resolves.toBe(true);
    });

    it('compte sans rien perdre des incréments simultanés, sur une fenêtre fixe', async () => {
      const resultats = await Promise.all(Array.from({ length: 25 }, () => cache.incrementer('essai:compteur', 60)));

      expect(resultats.map((r) => r!.valeur).sort((a, b) => a - b)).toEqual(Array.from({ length: 25 }, (_, i) => i + 1));
      // La fenêtre n'est pas prolongée par les incréments
      expect(resultats.every((r) => r!.ttlRestant > 55 && r!.ttlRestant <= 60)).toBe(true);
    });

    it('répond à la sonde de disponibilité', async () => {
      await expect(cache.estDisponible()).resolves.toBe(true);
    });
  });

  describe('publication et réception', () => {
    let publicateur: RedisPublicateurEvenements;
    let cache: RedisCache;
    let recepteur: RecepteurEvenements;
    const gestionnaire = {
      dangerDurable: jest.fn().mockResolvedValue(undefined),
      pointConfirme: jest.fn().mockResolvedValue(undefined),
      zoneProposee: jest.fn().mockResolvedValue(undefined),
    };

    beforeAll(async () => {
      publicateur = new RedisPublicateurEvenements(config());
      await publicateur.onModuleInit();
      cache = new RedisCache(config());
      await cache.onModuleInit();
      recepteur = new RecepteurEvenements(config(), cache, gestionnaire as unknown as GestionnaireEvenementsRecus);
      recepteur.onModuleInit();
      // L'abonnement est en place quand Redis compte un abonné sur chaque canal écouté
      await attendre(async () => {
        const reponse = (await direct.call('PUBSUB', 'NUMSUB', 'communautaire.evenements', 'prevention.zones')) as (string | number)[];
        return Number(reponse[1]) >= 1 && Number(reponse[3]) >= 1;
      });
    });

    afterAll(async () => {
      await recepteur.onModuleDestroy();
      await cache.onModuleDestroy();
      await publicateur.onModuleDestroy();
    });

    it('publie l’enveloppe JSON sur le canal de l’événement', async () => {
      const abonne = new Redis(URL_REDIS);
      const recus: { canal: string; message: string }[] = [];
      abonne.on('message', (canal: string, message: string) => recus.push({ canal, message }));
      await abonne.subscribe('cartographie.points');

      const evenement = await publicateur.publier('point-routier.cree', { id: '42' });

      await attendre(() => recus.length === 1);
      expect(recus[0].canal).toBe('cartographie.points');
      expect(JSON.parse(recus[0].message)).toEqual(evenement);
      abonne.disconnect();
    });

    it('reçoit un événement d’un autre service et ne le traite qu’une fois', async () => {
      const evenement = {
        id: `evt-${Date.now()}`,
        type: 'evenement.danger-durable',
        source: 'communautaire',
        date: new Date().toISOString(),
        version: 1,
        donnees: { codeCategorie: 'NID_DE_POULE' },
      };

      await direct.publish('communautaire.evenements', JSON.stringify(evenement));
      await direct.publish('communautaire.evenements', JSON.stringify(evenement));
      await direct.publish('prevention.zones', 'pas du json');

      await attendre(() => gestionnaire.dangerDurable.mock.calls.length === 1);
      await new Promise((resoudre) => setTimeout(resoudre, 200));
      expect(gestionnaire.dangerDurable).toHaveBeenCalledTimes(1);
      expect(gestionnaire.dangerDurable).toHaveBeenCalledWith(expect.objectContaining({ id: evenement.id }));
      await expect(direct.ttl(cleIdempotence(evenement.id))).resolves.toBeGreaterThan(600_000);
    });
  });

  it('le publicateur rend l’événement sans erreur quand Redis est injoignable', async () => {
    const enPanne = new RedisPublicateurEvenements(config({ REDIS_URL: 'redis://127.0.0.1:1/15' }), [0, 0]);
    await enPanne.onModuleInit();

    await expect(enPanne.publier('categorie.creee', { code: 'X' })).resolves.toMatchObject({ type: 'categorie.creee' });
    await enPanne.onModuleDestroy();
  });
});
