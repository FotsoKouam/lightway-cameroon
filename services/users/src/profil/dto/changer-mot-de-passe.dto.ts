import { IsString, Length } from 'class-validator';
import { LONGUEUR_MAX_MOT_DE_PASSE, LONGUEUR_MIN_MOT_DE_PASSE } from '../../common/constantes';

export class ChangerMotDePasseDto {
  @IsString()
  motDePasseActuel: string;

  @IsString()
  @Length(LONGUEUR_MIN_MOT_DE_PASSE, LONGUEUR_MAX_MOT_DE_PASSE, {
    message: `Le nouveau mot de passe doit contenir entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
  })
  nouveauMotDePasse: string;
}
