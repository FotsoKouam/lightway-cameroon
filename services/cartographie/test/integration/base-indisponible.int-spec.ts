import { PrismaClient } from '@prisma/client';
import { estBaseIndisponible } from '../../src/common/filters/filtre-exceptions.filter';

// Les erreurs que Prisma lève réellement quand la base ne répond pas sont bien reconnues
// par le filtre (→ 503), qu'il s'agisse d'une requête du client ou de SQL brut.
describe('Base injoignable (erreurs Prisma réelles)', () => {
  // Port 1 : rien n'y écoute, la connexion est refusée tout de suite
  const injoignable = new PrismaClient({
    datasources: { db: { url: 'postgresql://lightway:x@127.0.0.1:1/lightway_carto_test?connect_timeout=2' } },
  });

  afterAll(async () => {
    await injoignable.$disconnect();
  });

  it('reconnaît l’échec d’une requête du client Prisma', async () => {
    const erreur = await injoignable.favori.findMany().catch((e: unknown) => e);

    expect(estBaseIndisponible(erreur)).toBe(true);
  });

  it('reconnaît l’échec d’une requête SQL brute', async () => {
    const erreur = await injoignable.$queryRaw`SELECT 1`.catch((e: unknown) => e);

    expect(estBaseIndisponible(erreur)).toBe(true);
  });
});
