import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { LONGUEUR_MAX_MOT_DE_PASSE } from '../../common/constantes';
import { normaliserIdentifiant } from './transformations';

// Corps de POST /auth/login (schéma LoginRequest du contrat)
export class ConnexionDto {
  @Transform(normaliserIdentifiant)
  @IsString()
  @IsNotEmpty({ message: "L'identifiant est obligatoire" })
  @MaxLength(100)
  identifiant: string;

  @IsString()
  @IsNotEmpty({ message: 'Le mot de passe est obligatoire' })
  @MaxLength(LONGUEUR_MAX_MOT_DE_PASSE)
  motDePasse: string;
}
