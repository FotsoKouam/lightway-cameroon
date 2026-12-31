import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  dateLimiteConservation,
  DELAI_PREMIERE_PURGE_MS,
  INTERVALLE_PURGE_MS,
  PurgeTrajetsService,
  TAILLE_LOT,
} from './purge-trajets.service';
import { TrajetsRepository } from './trajets.repository';

describe('dateLimiteConservation', () => {
  it('recule de 12 mois exactement', () => {
    expect(dateLimiteConservation(new Date('2026-12-30T21:00:00.000Z')).toISOString()).toBe('2025-12-30T21:00:00.000Z');
  });

  it('gère le 29 février (aucun 29 février l’année précédente)', () => {
    expect(dateLimiteConservation(new Date('2028-02-29T10:00:00.000Z')).toISOString()).toBe('2027-03-01T10:00:00.000Z');
  });
});

describe('PurgeTrajetsService', () => {
  let supprimerCreesAvant: jest.Mock;

  const creer = (mode = 'development') =>
    new PurgeTrajetsService(
      { supprimerCreesAvant } as unknown as TrajetsRepository,
      { get: () => mode } as unknown as ConfigService,
    );

  beforeEach(() => {
    supprimerCreesAvant = jest.fn();
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  it('supprime par lots jusqu’à un lot incomplet', async () => {
    supprimerCreesAvant.mockResolvedValueOnce(TAILLE_LOT).mockResolvedValueOnce(TAILLE_LOT).mockResolvedValueOnce(12);

    const total = await creer().purger(new Date('2026-12-30T21:00:00.000Z'));

    expect(total).toBe(2 * TAILLE_LOT + 12);
    expect(supprimerCreesAvant).toHaveBeenCalledTimes(3);
    expect(supprimerCreesAvant).toHaveBeenCalledWith(new Date('2025-12-30T21:00:00.000Z'), TAILLE_LOT);
  });

  it('s’arrête après 100 lots, pour ne pas occuper la base indéfiniment', async () => {
    supprimerCreesAvant.mockResolvedValue(TAILLE_LOT);

    await creer().purger();

    expect(supprimerCreesAvant).toHaveBeenCalledTimes(100);
  });

  it('ne lève jamais d’erreur si la base est en panne, et garde le compte déjà supprimé', async () => {
    supprimerCreesAvant.mockResolvedValueOnce(TAILLE_LOT).mockRejectedValueOnce(new Error('connexion perdue'));

    await expect(creer().purger()).resolves.toBe(TAILLE_LOT);
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });

  it('lance une purge 1 minute après le démarrage, puis toutes les 6 heures', async () => {
    jest.useFakeTimers();
    supprimerCreesAvant.mockResolvedValue(0);
    const service = creer();

    service.onApplicationBootstrap();
    await jest.advanceTimersByTimeAsync(DELAI_PREMIERE_PURGE_MS);
    expect(supprimerCreesAvant).toHaveBeenCalledTimes(1);
    await jest.advanceTimersByTimeAsync(INTERVALLE_PURGE_MS);
    expect(supprimerCreesAvant).toHaveBeenCalledTimes(2);

    service.onApplicationShutdown();
    await jest.advanceTimersByTimeAsync(INTERVALLE_PURGE_MS);
    expect(supprimerCreesAvant).toHaveBeenCalledTimes(2);
  });

  it('reste inactive pendant les tests', async () => {
    jest.useFakeTimers();
    creer('test').onApplicationBootstrap();

    await jest.advanceTimersByTimeAsync(INTERVALLE_PURGE_MS);
    expect(supprimerCreesAvant).not.toHaveBeenCalled();
  });
});
