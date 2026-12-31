import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

// Plus grand entier d'une colonne INTEGER PostgreSQL : au-delà, la base refuserait la requête
export const ID_MAX = 2_147_483_647;

// Paramètre « :id » d'une route : entier positif (400 VALIDATION_ERROR sinon, jamais 500)
//   @Delete(':id') supprimer(@Param() { id }: IdParamDto) { ... }
export class IdParamDto {
  @Type(() => Number)
  @IsInt({ message: 'id doit être un entier' })
  @Min(1, { message: 'id doit être un entier positif' })
  @Max(ID_MAX, { message: 'id est trop grand' })
  id: number;
}
