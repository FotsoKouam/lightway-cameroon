import { IsISO8601, IsOptional } from 'class-validator';
import { EstBbox } from '../../../common/bbox';

// Paramètres de GET /api/internal/points-routiers (voir docs/api-carto.md)
export class PointsRoutiersInternesDto {
  @IsOptional()
  @EstBbox()
  bbox?: string;

  @IsOptional()
  @IsISO8601({ strict: true }, { message: 'depuis doit être une date ISO 8601 (ex. 2026-12-30T19:00:00.000Z)' })
  depuis?: string;
}

// Paramètres de GET /api/internal/zones-dangereuses
export class ZonesDangereusesInternesDto {
  @EstBbox()
  bbox: string;
}
