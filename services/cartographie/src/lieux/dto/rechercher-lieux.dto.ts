import { Transform, Type } from 'class-transformer';
import { IsInt, IsLatitude, IsLongitude, IsOptional, IsString, Length, Max, Min, ValidateIf } from 'class-validator';

export const LIMITE_PAR_DEFAUT = 10;

// Paramètres de GET /api/carto/lieux (voir docs/api-carto.md)
export class RechercherLieuxDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'q doit être un texte' })
  @Length(3, 100, { message: 'q doit contenir de 3 à 100 caractères' })
  q: string;

  // lat et lng vont ensemble : si l'un est fourni, l'autre devient obligatoire
  @ValidateIf((dto: RechercherLieuxDto) => dto.lat !== undefined || dto.lng !== undefined)
  @Type(() => Number)
  @IsLatitude({ message: 'lat doit être une latitude (de -90 à 90), fournie avec lng' })
  lat?: number;

  @ValidateIf((dto: RechercherLieuxDto) => dto.lat !== undefined || dto.lng !== undefined)
  @Type(() => Number)
  @IsLongitude({ message: 'lng doit être une longitude (de -180 à 180), fournie avec lat' })
  lng?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'limite doit être un entier' })
  @Min(1, { message: 'limite doit valoir au moins 1' })
  @Max(20, { message: 'limite doit valoir au plus 20' })
  limite: number = LIMITE_PAR_DEFAUT;
}
