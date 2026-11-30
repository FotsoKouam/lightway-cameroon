import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normaliserIdentifiant } from './transformations';

export class MotDePasseOublieDto {
  @Transform(normaliserIdentifiant)
  @IsString()
  @IsNotEmpty({ message: "L'identifiant est obligatoire" })
  @MaxLength(100)
  identifiant: string;
}
