import { Langue, NatureCompte } from '@prisma/client';
import { Transform } from 'class-transformer';
import { Equals, IsEnum, IsIn, IsNotEmpty, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { LONGUEUR_MAX_MOT_DE_PASSE, LONGUEUR_MIN_MOT_DE_PASSE } from '../../common/constantes';
import { nettoyer, normaliserIdentifiant } from './transformations';

// Un administrateur ne peut pas s'inscrire lui-même : il est créé par un autre administrateur
export const NATURES_INSCRIPTION = [
  NatureCompte.UTILISATEUR,
  NatureCompte.CONDUCTEUR,
  NatureCompte.INSTITUTION,
  NatureCompte.ENTREPRISE,
] as const;

export type NatureInscription = (typeof NATURES_INSCRIPTION)[number];

// Natures qui doivent consentir à la collecte de leur position pour s'inscrire
export const NATURES_AVEC_CONSENTEMENT: NatureCompte[] = [NatureCompte.UTILISATEUR, NatureCompte.CONDUCTEUR];

// Corps de POST /auth/register (schéma RegisterRequest du contrat)
export class InscriptionDto {
  @IsIn(NATURES_INSCRIPTION, {
    message: 'La nature doit être UTILISATEUR, CONDUCTEUR, INSTITUTION ou ENTREPRISE',
  })
  nature: NatureInscription;

  @Transform(nettoyer)
  @IsString()
  @Length(2, 120, { message: 'Le nom doit contenir entre 2 et 120 caractères' })
  nom: string;

  @Transform(normaliserIdentifiant)
  @IsString()
  @Length(3, 50, { message: "L'identifiant doit contenir entre 3 et 50 caractères" })
  @Matches(/^[a-z0-9@._+-]+$/, {
    message: "L'identifiant ne peut contenir que des lettres, des chiffres et les caractères @ . _ + -",
  })
  identifiant: string;

  @IsString()
  @Length(LONGUEUR_MIN_MOT_DE_PASSE, LONGUEUR_MAX_MOT_DE_PASSE, {
    message: `Le mot de passe doit contenir entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
  })
  motDePasse: string;

  // Numéro de téléphone ou adresse e-mail
  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty({ message: 'Le contact est obligatoire' })
  @MaxLength(100)
  contact: string;

  @IsEnum(Langue, { message: 'La langue doit être FR ou EN' })
  langue: Langue;

  @ValidateIf((dto: InscriptionDto) => NATURES_AVEC_CONSENTEMENT.includes(dto.nature))
  @Equals(true, { message: 'Le consentement à la collecte de la position est obligatoire pour s’inscrire' })
  consentementPosition?: boolean;

  @ValidateIf((dto: InscriptionDto) => dto.nature === NatureCompte.INSTITUTION)
  @Transform(nettoyer)
  @IsString({ message: "Le nom de l'institution est obligatoire" })
  @Length(2, 150)
  nomInstitution?: string;

  @ValidateIf((dto: InscriptionDto) => dto.nature === NatureCompte.INSTITUTION)
  @Transform(nettoyer)
  @IsString({ message: "Le type d'institution est obligatoire" })
  @Length(2, 100)
  typeInstitution?: string;

  @ValidateIf((dto: InscriptionDto) => dto.nature === NatureCompte.ENTREPRISE)
  @Transform(nettoyer)
  @IsString({ message: 'La raison sociale est obligatoire' })
  @Length(2, 150)
  raisonSociale?: string;

  @ValidateIf((dto: InscriptionDto) => dto.nature === NatureCompte.ENTREPRISE)
  @Transform(nettoyer)
  @IsString({ message: "Le secteur d'activité est obligatoire" })
  @Length(2, 100)
  secteurActivite?: string;
}
