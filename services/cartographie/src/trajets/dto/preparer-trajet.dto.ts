import { Type } from 'class-transformer';
import { IsDefined, IsInt, IsOptional, Max, Min, ValidateNested } from 'class-validator';
import { ID_MAX } from '../../common/dto/id-param.dto';
import { PositionCamerounDto } from '../../common/dto/position-cameroun.dto';

// Corps de POST /api/carto/trajets (voir docs/api-carto.md)
export class PreparerTrajetDto {
  // Position actuelle du conducteur
  @IsDefined({ message: 'depart est obligatoire' })
  @ValidateNested()
  @Type(() => PositionCamerounDto)
  depart: PositionCamerounDto;

  @IsInt({ message: 'idLieuDestination doit être un entier' })
  @Min(1, { message: 'idLieuDestination doit être un entier positif' })
  @Max(ID_MAX, { message: 'idLieuDestination est trop grand' })
  idLieuDestination: number;

  // Direction actuelle du véhicule : évite de proposer un départ à contresens
  @IsOptional()
  @IsInt({ message: 'cap doit être un entier' })
  @Min(0, { message: 'cap doit être compris entre 0 et 359' })
  @Max(359, { message: 'cap doit être compris entre 0 et 359' })
  cap?: number;
}
