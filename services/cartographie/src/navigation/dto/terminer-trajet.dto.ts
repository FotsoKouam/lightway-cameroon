import { StatutTrajet } from '@prisma/client';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

// Statuts de fin acceptés par PATCH /trajets/:id
export const STATUTS_FINAUX = [StatutTrajet.TERMINE, StatutTrajet.ABANDONNE] as const;
export type StatutFinal = (typeof STATUTS_FINAUX)[number];

// Distance parcourue maximale acceptée : 10 000 km, bien au-delà de tout trajet au Cameroun
const DISTANCE_PARCOURUE_MAX = 10_000_000;

// Corps de PATCH /api/carto/trajets/:id (voir docs/api-carto.md)
export class TerminerTrajetDto {
  // TERMINE : arrivée à moins de 30 m de la destination ; ABANDONNE : arrêt par le conducteur
  @IsIn(STATUTS_FINAUX, { message: 'statut doit valoir TERMINE ou ABANDONNE' })
  statut: StatutFinal;

  @IsOptional()
  @IsInt({ message: 'distanceParcourueMetres doit être un entier' })
  @Min(0, { message: 'distanceParcourueMetres doit être positif ou nul' })
  @Max(DISTANCE_PARCOURUE_MAX, { message: 'distanceParcourueMetres est trop grand' })
  distanceParcourueMetres?: number;
}
