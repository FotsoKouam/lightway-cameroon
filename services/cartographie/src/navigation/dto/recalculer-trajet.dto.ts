import { Type } from 'class-transformer';
import { IsDefined, IsInt, Max, Min, ValidateNested } from 'class-validator';
import { PositionCamerounDto } from '../../common/dto/position-cameroun.dto';

// Corps de POST /api/carto/trajets/:id/recalcul (voir docs/api-carto.md)
export class RecalculerTrajetDto {
  // Position actuelle du conducteur, au Cameroun
  @IsDefined({ message: 'position est obligatoire' })
  @ValidateNested()
  @Type(() => PositionCamerounDto)
  position: PositionCamerounDto;

  // Obligatoire ici : sans lui, l'itinéraire pourrait commencer par un demi-tour
  @IsDefined({ message: 'cap est obligatoire' })
  @IsInt({ message: 'cap doit être un entier' })
  @Min(0, { message: 'cap doit être compris entre 0 et 359' })
  @Max(359, { message: 'cap doit être compris entre 0 et 359' })
  cap: number;
}
