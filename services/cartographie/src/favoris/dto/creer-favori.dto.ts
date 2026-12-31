import { Transform } from 'class-transformer';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';
import { ID_MAX } from '../../common/dto/id-param.dto';

// Corps de POST /api/carto/favoris (voir docs/api-carto.md)
export class CreerFavoriDto {
  // Espaces en trop retirés : « Maison » et «  Maison  » sont le même nom
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value))
  @IsString({ message: 'nom doit être un texte' })
  @Length(1, 50, { message: 'nom doit contenir de 1 à 50 caractères' })
  nom: string;

  // Pas de conversion : dans un corps JSON, l'identifiant doit déjà être un nombre
  @IsInt({ message: 'idLieu doit être un entier' })
  @Min(1, { message: 'idLieu doit être un entier positif' })
  @Max(ID_MAX, { message: 'idLieu est trop grand' })
  idLieu: number;
}
