import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisCache } from './redis.cache';

// Client ioredis simulé : aucune connexion réelle
const client = {
  on: jest.fn(),
  connect: jest.fn(),
  disconnect: jest.fn(),
  get: jest.fn(),
  set: jest.fn(),
  del: jest.fn(),
  ping: jest.fn(),
  multi: jest.fn(),
};
// Transaction simulée : chaque commande renvoie la transaction, exec() donne les résultats
const transaction = { set: jest.fn(), incr: jest.fn(), ttl: jest.fn(), exec: jest.fn() };
jest.mock('ioredis', () => ({ __esModule: true, default: jest.fn(() => client) }));

describe('RedisCache', () => {
  let cache: RedisCache;
  let avertir: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    avertir = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    cache = new RedisCache({ get: () => 'redis://redis.test:6379' } as unknown as ConfigService);
  });

  afterEach(() => avertir.mockRestore());

  it('stocke en JSON avec une durée de vie en secondes', async () => {
    await cache.ecrire('cle', { a: 1 }, 3600);
    expect(client.set).toHaveBeenCalledWith('cle', '{"a":1}', 'EX', 3600);
  });

  it('relit la valeur, ou null si la clé est absente', async () => {
    client.get.mockResolvedValueOnce('{"a":1}').mockResolvedValueOnce(null);

    await expect(cache.lire('cle')).resolves.toEqual({ a: 1 });
    await expect(cache.lire('absente')).resolves.toBeNull();
  });

  it('fait comme si la clé était absente quand Redis est en panne, avec un seul avertissement', async () => {
    client.get.mockRejectedValue(new Error('Connection is closed.'));
    client.set.mockRejectedValue(new Error('Connection is closed.'));

    await expect(cache.lire('cle')).resolves.toBeNull();
    await expect(cache.ecrire('cle', 1, 60)).resolves.toBeUndefined();
    await expect(cache.lire('cle')).resolves.toBeNull();
    expect(avertir).toHaveBeenCalledTimes(1);
  });

  it('pose une clé seulement si elle est absente (SET NX)', async () => {
    client.set.mockResolvedValueOnce('OK').mockResolvedValueOnce(null);

    await expect(cache.ajouterSiAbsente('evt:1', 1, 86400)).resolves.toBe(true);
    await expect(cache.ajouterSiAbsente('evt:1', 1, 86400)).resolves.toBe(false);
    expect(client.set).toHaveBeenCalledWith('evt:1', '1', 'EX', 86400, 'NX');
  });

  it('considère la clé comme nouvelle quand Redis est en panne, et ignore la suppression', async () => {
    client.set.mockRejectedValue(new Error('Connection is closed.'));
    client.del.mockRejectedValue(new Error('Connection is closed.'));

    await expect(cache.ajouterSiAbsente('evt:1', 1, 60)).resolves.toBe(true);
    await expect(cache.supprimer('evt:1')).resolves.toBeUndefined();
  });

  describe('incrementer', () => {
    beforeEach(() => {
      client.multi.mockReturnValue(transaction);
      for (const commande of ['set', 'incr', 'ttl'] as const) transaction[commande].mockReturnValue(transaction);
    });

    it('crée le compteur avec sa durée, l’augmente et donne le temps restant, en une transaction', async () => {
      transaction.exec.mockResolvedValue([[null, 'OK'], [null, 1], [null, 60]]);

      await expect(cache.incrementer('limite:x', 60)).resolves.toEqual({ valeur: 1, ttlRestant: 60 });
      expect(transaction.set).toHaveBeenCalledWith('limite:x', '0', 'EX', 60, 'NX');
      expect(transaction.incr).toHaveBeenCalledWith('limite:x');
    });

    it('renvoie null quand Redis est en panne ou refuse la transaction', async () => {
      transaction.exec.mockResolvedValueOnce([[new Error('WRONGTYPE'), null], [null, 1], [null, 60]]);
      await expect(cache.incrementer('limite:x', 60)).resolves.toBeNull();

      transaction.exec.mockRejectedValueOnce(new Error('Connection is closed.'));
      await expect(cache.incrementer('limite:x', 60)).resolves.toBeNull();
    });
  });

  it('répond à la sonde de disponibilité par PING', async () => {
    client.ping.mockResolvedValueOnce('PONG').mockRejectedValueOnce(new Error('Connection is closed.'));

    await expect(cache.estDisponible()).resolves.toBe(true);
    await expect(cache.estDisponible()).resolves.toBe(false);
  });

  it('démarre même si Redis est injoignable', async () => {
    client.connect.mockRejectedValue(new Error('connect ECONNREFUSED'));

    await expect(cache.onModuleInit()).resolves.toBeUndefined();
    expect(avertir).toHaveBeenCalledTimes(1);
  });
});
