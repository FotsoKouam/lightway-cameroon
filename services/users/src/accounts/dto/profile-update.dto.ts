import { Langue } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString, Length, MaxLength } from 'class-validator';
import { nettoyer } from '../../auth/dto/transformations';

// Corps de PATCH /accounts/me et PATCH /admin/accounts/{idCompte} (schéma ProfileUpdate du contrat).
// Tous les champs sont facultatifs ; la nature, le statut et l'identifiant ne sont pas modifiables.
// Les champs propres à une nature (institution, entreprise) sont contrôlés par le service,
// qui connaît la nature du compte visé.
export class ProfileUpdateDto {
  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @Length(2, 120, { message: 'Le nom doit contenir entre 2 et 120 caractères' })
  nom?: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty({ message: 'Le contact ne peut pas être vide' })
  @MaxLength(100)
  contact?: string;

  @IsOptional()
  @IsEnum(Langue, { message: 'La langue doit être FR ou EN' })
  langue?: Langue;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @Length(2, 150)
  nomInstitution?: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @Length(2, 100)
  typeInstitution?: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @Length(2, 150)
  raisonSociale?: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @Length(2, 100)
  secteurActivite?: string;
}
