import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class RafraichissementDto {
  @IsString()
  @IsNotEmpty({ message: 'Le jeton de rafraîchissement est obligatoire' })
  @MaxLength(200)
  jetonRafraichissement: string;
}
