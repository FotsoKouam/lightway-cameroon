import { Langue } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsString, Length, Matches } from 'class-validator';
import { LONGUEUR_MAX_MOT_DE_PASSE, LONGUEUR_MIN_MOT_DE_PASSE } from '../../common/constantes';
import { nettoyer, normaliserIdentifiant } from '../../auth/dto/transformations';

export class CreerAdminDto {
  @Transform(nettoyer)
  @IsString()
  @Length(2, 120, { message: 'Le nom doit contenir entre 2 et 120 caractères' })
  nom: string;

  @Transform(normaliserIdentifiant)
  @IsString()
  @Length(3, 50, { message: "L'identifiant doit contenir entre 3 et 50 caractères" })
  @Matches(/^[a-z0-9@._+-]+$/, {
    message: "L'identifiant ne peut contenir que des lettres, chiffres et les caractères @ . _ + -",
  })
  identifiant: string;

  @IsString()
  @Length(LONGUEUR_MIN_MOT_DE_PASSE, LONGUEUR_MAX_MOT_DE_PASSE, {
    message: `Le mot de passe doit contenir entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
  })
  motDePasse: string;

  @Transform(nettoyer)
  @IsString()
  @Length(1, 100)
  contact: string;

  @IsEnum(Langue, { message: 'La langue doit être FR ou EN' })
  langue: Langue;
}
