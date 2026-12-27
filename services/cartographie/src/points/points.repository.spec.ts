import { PrismaService } from '../db/prisma.service';
import { ReseauRepository } from '../reseau/reseau.repository';
import { PointsRepository } from './points.repository';

// Les stubs ne touchent pas la base : un PrismaService factice suffit
const prisma = {} as PrismaService;

describe('Stubs des requêtes spatiales', () => {
  const points = new PointsRepository(prisma);
  const reseau = new ReseauRepository(prisma);

  it('renvoient des résultats vides', async () => {
    await expect(points.pointsDansRayon(3.848, 11.502, 500)).resolves.toEqual([]);
    await expect(points.pointsLeLongDe({ type: 'LineString', coordinates: [[11.5, 3.84], [11.52, 3.86]] })).resolves.toEqual([]);
    await expect(points.pointsDansZone({ ouest: 11.4, sud: 3.8, est: 11.6, nord: 3.95 })).resolves.toEqual([]);
    await expect(reseau.tronconLePlusProche(3.848, 11.502)).resolves.toBeNull();
  });
});
