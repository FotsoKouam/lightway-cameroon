import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { normaliserIdentifiant } from './transformations';

export class ConnexionDto {
  @Transform(normaliserIdentifiant)
  @IsString()
  @IsNotEmpty({ message: "L'identifiant est obligatoire" })
  @MaxLength(100)
  identifiant: string;

  @IsString()
  @IsNotEmpty({ message: 'Le mot de passe est obligatoire' })
  @MaxLength(200)
  motDePasse: string;
}
