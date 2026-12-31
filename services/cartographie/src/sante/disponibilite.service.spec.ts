import { PrismaService } from '../db/prisma.service';
import { Cache } from '../integration/cache/cache';
import { FournisseurItineraire } from '../integration/itineraire/fournisseur-itineraire';
import { DisponibiliteService } from './disponibilite.service';

function service(base: () => Promise<unknown>, redis: () => Promise<boolean>, osrm: () => Promise<boolean>) {
  return new DisponibiliteService(
    { $queryRaw: () => base() } as unknown as PrismaService,
    { estDisponible: redis } as unknown as Cache,
    { estDisponible: osrm } as unknown as FournisseurItineraire,
  );
}

const ok = async () => true;
const ko = async () => false;

describe('DisponibiliteService', () => {
  it('est « ok » quand tout répond', async () => {
    await expect(service(async () => [{ '?column?': 1 }], ok, ok).verifier()).resolves.toEqual({
      status: 'ok',
      dependances: { base: 'ok', redis: 'ok', osrm: 'ok' },
    });
  });

  it('est « degrade » sans Redis ou sans OSRM', async () => {
    await expect(service(async () => [], ko, ok).verifier()).resolves.toMatchObject({
      status: 'degrade',
      dependances: { redis: 'indisponible', osrm: 'ok' },
    });
    await expect(service(async () => [], ok, ko).verifier()).resolves.toMatchObject({ status: 'degrade' });
  });

  it('est « indisponible » quand la base ne répond pas, sans lever d’erreur', async () => {
    const resultat = await service(() => Promise.reject(new Error('P1001')), ok, ok).verifier();

    expect(resultat).toEqual({ status: 'indisponible', dependances: { base: 'indisponible', redis: 'ok', osrm: 'ok' } });
  });

  it('considère une sonde trop lente comme indisponible (2 s au plus)', async () => {
    jest.useFakeTimers();
    try {
      const enAttente = service(() => new Promise(() => undefined), ok, ok).verifier();
      await jest.advanceTimersByTimeAsync(2000);

      await expect(enAttente).resolves.toMatchObject({ status: 'indisponible' });
    } finally {
      jest.useRealTimers();
    }
  });
});
