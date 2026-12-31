import { StatutTrajet } from '@prisma/client';
import { PrismaService } from '../db/prisma.service';
import { TrajetsRepository } from './trajets.repository';

// Le SQL lui-même est testé sur une vraie base PostGIS dans test/integration/trajets.int-spec.ts ;
// ici, on vérifie seulement que chaque opération reste limitée au compte et au statut attendus.
describe('TrajetsRepository', () => {
  let prisma: { trajet: { updateMany: jest.Mock; findFirst: jest.Mock }; $queryRaw: jest.Mock; $executeRaw: jest.Mock };
  let depot: TrajetsRepository;

  beforeEach(() => {
    prisma = { trajet: { updateMany: jest.fn(), findFirst: jest.fn() }, $queryRaw: jest.fn(), $executeRaw: jest.fn() };
    depot = new TrajetsRepository(prisma as unknown as PrismaService);
  });

  it('ne change le statut que si le trajet est au compte et au statut attendus', async () => {
    const dateDebut = new Date();
    prisma.trajet.updateMany.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });

    await expect(depot.changerStatut(7, 3, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut })).resolves.toBe(true);
    await expect(depot.changerStatut(7, 3, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut })).resolves.toBe(false);
    expect(prisma.trajet.updateMany).toHaveBeenCalledWith({
      where: { id: 3, compteId: 7, statut: StatutTrajet.PREPARE },
      data: { statut: StatutTrajet.EN_COURS, dateDebut },
    });
  });

  it('distingue un trajet sans synthèse (null) d’un trajet inexistant (undefined)', async () => {
    prisma.trajet.findFirst.mockResolvedValueOnce({ synthese: null }).mockResolvedValueOnce(null);

    await expect(depot.trouverSynthese(7, 3)).resolves.toBeNull();
    await expect(depot.trouverSynthese(7, 4)).resolves.toBeUndefined();
    expect(prisma.trajet.findFirst).toHaveBeenCalledWith({ where: { id: 3, compteId: 7 }, select: { synthese: true } });
  });

  it('renvoie null pour un trajet absent, et convertit la position de départ', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 3, departLat: '3.8667', departLng: '11.5167', statut: 'PREPARE' }]);

    await expect(depot.trouver(7, 3)).resolves.toBeNull();
    await expect(depot.trouver(7, 3)).resolves.toEqual({ id: 3, statut: 'PREPARE', depart: { lat: 3.8667, lng: 11.5167 } });
  });

  it('indique si le recalcul a modifié le trajet', async () => {
    prisma.$executeRaw.mockResolvedValueOnce(1).mockResolvedValueOnce(0);
    const itineraire = { geometrie: { type: 'LineString' as const, coordinates: [] as [number, number][] }, distanceMetres: 1, dureeEstimeeSecondes: 1, instructions: [] };

    await expect(depot.remplacerItineraire(7, 3, itineraire)).resolves.toBe(true);
    await expect(depot.remplacerItineraire(7, 3, itineraire)).resolves.toBe(false);
  });
});
