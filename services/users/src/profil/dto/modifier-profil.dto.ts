import { Langue } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { nettoyer } from '../../auth/dto/transformations';

export class ModifierProfilDto {
  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty({ message: 'Le nom est obligatoire' })
  @MaxLength(120)
  nom: string;

  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty({ message: 'Le contact est obligatoire' })
  @MaxLength(100)
  contact: string;

  @IsEnum(Langue, { message: 'La langue doit être FR ou EN' })
  langue: Langue;
}
