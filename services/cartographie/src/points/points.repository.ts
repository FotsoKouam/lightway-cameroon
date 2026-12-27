import { Injectable } from '@nestjs/common';
import { PrismaService } from '../db/prisma.service';
import { Bbox, LigneGeoJson } from '../common/types/geo.types';
import { PointRoutier } from './points.types';

// Requêtes spatiales sur les points routiers (Dev 1).
// STUBS : aucune requête PostGIS pour l'instant, les retours sont vides.
// Les vraies requêtes passeront par this.prisma.$queryRaw (voir README).
@Injectable()
export class PointsRepository {
  constructor(private readonly prisma: PrismaService) {}

  // Points actifs à moins de rayonMetres de (lat, lng), du plus proche au plus éloigné.
  // TODO: ST_DWithin(position::geography, ST_MakePoint(lng, lat)::geography, rayon) + ORDER BY ST_Distance
  async pointsDansRayon(lat: number, lng: number, rayonMetres: number): Promise<PointRoutier[]> {
    void [lat, lng, rayonMetres];
    return [];
  }

  // Points actifs situés à moins de distanceMaxMetres d'une ligne (ex. trajet calculé),
  // dans l'ordre de passage le long de la ligne.
  // TODO: ST_DWithin(position::geography, ST_GeomFromGeoJSON(ligne)::geography, distance)
  //       + ORDER BY ST_LineLocatePoint(ligne, position)
  async pointsLeLongDe(geometrie: LigneGeoJson, distanceMaxMetres = 50): Promise<PointRoutier[]> {
    void [geometrie, distanceMaxMetres];
    return [];
  }

  // Points actifs contenus dans un rectangle (affichage de la carte : GET /carto/points?bbox=).
  // TODO: position && ST_MakeEnvelope(ouest, sud, est, nord, 4326) (utilise l'index GiST)
  async pointsDansZone(bbox: Bbox): Promise<PointRoutier[]> {
    void bbox;
    return [];
  }
}
