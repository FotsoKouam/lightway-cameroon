import { IsNumber, Max, Min } from 'class-validator';
import { BORNES_CAMEROUN } from '../geo';

const { latMin, latMax, lngMin, lngMax } = BORNES_CAMEROUN;

// Position GPS reçue dans un corps JSON, obligatoirement au Cameroun.
// À utiliser avec @ValidateNested() et @Type(() => PositionCamerounDto).
export class PositionCamerounDto {
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'lat doit être un nombre' })
  @Min(latMin, { message: `lat doit être au Cameroun (entre ${latMin} et ${latMax})` })
  @Max(latMax, { message: `lat doit être au Cameroun (entre ${latMin} et ${latMax})` })
  lat: number;

  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'lng doit être un nombre' })
  @Min(lngMin, { message: `lng doit être au Cameroun (entre ${lngMin} et ${lngMax})` })
  @Max(lngMax, { message: `lng doit être au Cameroun (entre ${lngMin} et ${lngMax})` })
  lng: number;
}
