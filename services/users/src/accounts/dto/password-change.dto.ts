import { IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';
import { LONGUEUR_MAX_MOT_DE_PASSE, LONGUEUR_MIN_MOT_DE_PASSE } from '../../common/constantes';

// Corps de PATCH /accounts/me/password (schéma PasswordChange du contrat)
export class PasswordChangeDto {
  @IsString()
  @IsNotEmpty({ message: 'Le mot de passe actuel est obligatoire' })
  @MaxLength(LONGUEUR_MAX_MOT_DE_PASSE)
  motDePasseActuel: string;

  @IsString()
  @Length(LONGUEUR_MIN_MOT_DE_PASSE, LONGUEUR_MAX_MOT_DE_PASSE, {
    message: `Le mot de passe doit contenir entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
  })
  nouveauMotDePasse: string;
}
