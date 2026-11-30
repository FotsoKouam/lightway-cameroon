import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Length, Matches, MaxLength } from 'class-validator';
import { nettoyer, normaliserIdentifiant } from './transformations';

export class ReinitialisationDto {
  @Transform(normaliserIdentifiant)
  @IsString()
  @IsNotEmpty({ message: "L'identifiant est obligatoire" })
  @MaxLength(100)
  identifiant: string;

  @Transform(nettoyer)
  @IsString()
  @Matches(/^\d{6}$/, { message: 'Le code doit contenir 6 chiffres' })
  code: string;

  @IsString()
  @Length(8, 72, { message: 'Le mot de passe doit contenir entre 8 et 72 caractères' })
  nouveauMotDePasse: string;
}
