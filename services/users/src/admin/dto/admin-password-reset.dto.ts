import { IsString, Length } from 'class-validator';
import { LONGUEUR_MAX_MOT_DE_PASSE, LONGUEUR_MIN_MOT_DE_PASSE } from '../../common/constantes';

// Corps de PUT /admin/accounts/{idCompte}/password (schéma AdminPasswordReset du contrat)
export class AdminPasswordResetDto {
  @IsString()
  @Length(LONGUEUR_MIN_MOT_DE_PASSE, LONGUEUR_MAX_MOT_DE_PASSE, {
    message: `Le mot de passe doit contenir entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
  })
  nouveauMotDePasse: string;
}
