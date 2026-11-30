import { Langue, NatureCompte } from '@prisma/client';
import { Transform } from 'class-transformer';
import { IsEnum, IsIn, IsOptional, IsString, Length, Matches, MaxLength, ValidateIf } from 'class-validator';
import { nettoyer, normaliserIdentifiant } from './transformations';

// Un administrateur ne peut pas s'inscrire lui-même : il est créé par un autre administrateur
export const NATURES_INSCRIPTION = [
  NatureCompte.UTILISATEUR,
  NatureCompte.CONDUCTEUR,
  NatureCompte.INSTITUTION,
  NatureCompte.ENTREPRISE,
] as const;

export type NatureInscription = (typeof NATURES_INSCRIPTION)[number];

export class InscriptionDto {
  @IsIn(NATURES_INSCRIPTION, {
    message: 'La nature doit être UTILISATEUR, CONDUCTEUR, INSTITUTION ou ENTREPRISE',
  })
  nature: NatureInscription;

  @Transform(normaliserIdentifiant)
  @IsString()
  @Length(3, 100, { message: "L'identifiant doit contenir entre 3 et 100 caractères" })
  @Matches(/^[a-z0-9@._+-]+$/, {
    message: "L'identifiant ne peut contenir que des lettres, des chiffres et les caractères @ . _ + -",
  })
  identifiant: string;

  // 72 caractères maximum : bcrypt ignore la suite
  @IsString()
  @Length(8, 72, { message: 'Le mot de passe doit contenir entre 8 et 72 caractères' })
  motDePasse: string;

  @Transform(nettoyer)
  @IsString()
  @Length(2, 100, { message: 'Le nom doit contenir entre 2 et 100 caractères' })
  nom: string;

  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @MaxLength(100)
  contact?: string;

  @IsOptional()
  @IsEnum(Langue, { message: 'La langue doit être FR ou EN' })
  langue?: Langue;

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
