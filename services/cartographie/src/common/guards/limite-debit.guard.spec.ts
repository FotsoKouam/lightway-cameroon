import { ExecutionContext, Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Cache } from '../../integration/cache/cache';
import { CacheMemoire } from '../../integration/provisoires/cache.provisoire';
import { cleLimiteDebit, LIMITES_DEBIT, LimiteDebitGuard, NomLimiteDebit } from './limite-debit.guard';

const contexte = (compteId: number | undefined) =>
  ({
    getHandler: () => undefined,
    switchToHttp: () => ({ getRequest: () => ({ user: compteId === undefined ? undefined : { id: compteId } }) }),
  }) as unknown as ExecutionContext;

const garde = (nom: NomLimiteDebit | undefined, cache: Cache) =>
  new LimiteDebitGuard({ get: () => nom } as unknown as Reflector, cache);

describe('LimiteDebitGuard', () => {
  let avertir: jest.SpyInstance;

  beforeEach(() => {
    avertir = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => avertir.mockRestore());

  it('laisse passer jusqu’à la limite, puis répond 429 avec le délai d’attente', async () => {
    const cache = new CacheMemoire();
    const g = garde('preparation-trajet', cache);
    const { max } = LIMITES_DEBIT['preparation-trajet'];

    for (let i = 0; i < max; i++) await expect(g.canActivate(contexte(7))).resolves.toBe(true);

    const erreur = await g.canActivate(contexte(7)).catch((e: unknown) => e);
    expect(erreur).toMatchObject({
      status: 429,
      response: { code: 'TOO_MANY_REQUESTS', retryAfterSeconds: expect.any(Number) },
    });
    const { retryAfterSeconds } = (erreur as { response: { retryAfterSeconds: number } }).response;
    expect(retryAfterSeconds).toBeGreaterThanOrEqual(1);
    expect(retryAfterSeconds).toBeLessThanOrEqual(60);
    // Un seul avertissement par dépassement, même si le compte insiste
    await g.canActivate(contexte(7)).catch(() => undefined);
    expect(avertir).toHaveBeenCalledTimes(1);
  });

  it('compte séparément chaque compte et chaque limite', async () => {
    const cache = new CacheMemoire();
    for (let i = 0; i < LIMITES_DEBIT['preparation-trajet'].max; i++) {
      await garde('preparation-trajet', cache).canActivate(contexte(7));
    }

    await expect(garde('preparation-trajet', cache).canActivate(contexte(8))).resolves.toBe(true);
    await expect(garde('recherche-lieux', cache).canActivate(contexte(7))).resolves.toBe(true);
    await expect(cache.lire(cleLimiteDebit('preparation-trajet', 7))).resolves.toBe(LIMITES_DEBIT['preparation-trajet'].max);
  });

  it('laisse passer quand Redis est en panne', async () => {
    const cache = { incrementer: jest.fn().mockResolvedValue(null) } as unknown as Cache;

    await expect(garde('recherche-lieux', cache).canActivate(contexte(7))).resolves.toBe(true);
  });

  it('ignore une route sans limite, ou une requête sans compte', async () => {
    const cache = { incrementer: jest.fn() } as unknown as Cache;

    await expect(garde(undefined, cache).canActivate(contexte(7))).resolves.toBe(true);
    await expect(garde('recherche-lieux', cache).canActivate(contexte(undefined))).resolves.toBe(true);
    expect(cache.incrementer).not.toHaveBeenCalled();
  });
});
