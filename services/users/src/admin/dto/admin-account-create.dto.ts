import { Langue, NatureCompte } from '@prisma/client';
import { Transform } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  ValidateIf,
} from 'class-validator';
import { nettoyer, normaliserIdentifiant } from '../../auth/dto/transformations';
import { LONGUEUR_MAX_MOT_DE_PASSE, LONGUEUR_MIN_MOT_DE_PASSE } from '../../common/constantes';
import { CODES_DROITS_CONTRAT } from '../droits-contrat';

// Corps de POST /admin/accounts (schéma AdminAccountCreate du contrat).
// Mêmes règles que l'inscription, avec toutes les natures (ADMINISTRATEUR compris) et des droits facultatifs.
export class AdminAccountCreateDto {
  @IsEnum(NatureCompte, { message: 'La nature doit être UTILISATEUR, CONDUCTEUR, ADMINISTRATEUR, INSTITUTION ou ENTREPRISE' })
  nature: NatureCompte;

  @Transform(nettoyer)
  @IsString()
  @Length(2, 120, { message: 'Le nom doit contenir entre 2 et 120 caractères' })
  nom: string;

  // Même normalisation que la connexion (minuscules) : sinon la personne ne pourrait pas se connecter
  @Transform(normaliserIdentifiant)
  @IsString()
  @Length(3, 50, { message: "L'identifiant doit contenir entre 3 et 50 caractères" })
  @Matches(/^[a-z0-9@._+-]+$/, {
    message: "L'identifiant ne peut contenir que des lettres, des chiffres et les caractères @ . _ + -",
  })
  identifiant: string;

  // Numéro de téléphone ou adresse e-mail
  @Transform(nettoyer)
  @IsString()
  @IsNotEmpty({ message: 'Le contact est obligatoire' })
  @MaxLength(100)
  contact: string;

  @IsString()
  @Length(LONGUEUR_MIN_MOT_DE_PASSE, LONGUEUR_MAX_MOT_DE_PASSE, {
    message: `Le mot de passe doit contenir entre ${LONGUEUR_MIN_MOT_DE_PASSE} et ${LONGUEUR_MAX_MOT_DE_PASSE} caractères`,
  })
  motDePasse: string;

  @IsEnum(Langue, { message: 'La langue doit être FR ou EN' })
  langue: Langue;

  @ValidateIf((dto: AdminAccountCreateDto) => dto.nature === NatureCompte.INSTITUTION)
  @Transform(nettoyer)
  @IsString({ message: "Le nom de l'institution est obligatoire" })
  @Length(2, 150)
  nomInstitution?: string;

  @ValidateIf((dto: AdminAccountCreateDto) => dto.nature === NatureCompte.INSTITUTION)
  @Transform(nettoyer)
  @IsString({ message: "Le type d'institution est obligatoire" })
  @Length(2, 100)
  typeInstitution?: string;

  @ValidateIf((dto: AdminAccountCreateDto) => dto.nature === NatureCompte.ENTREPRISE)
  @Transform(nettoyer)
  @IsString({ message: 'La raison sociale est obligatoire' })
  @Length(2, 150)
  raisonSociale?: string;

  @ValidateIf((dto: AdminAccountCreateDto) => dto.nature === NatureCompte.ENTREPRISE)
  @Transform(nettoyer)
  @IsString({ message: "Le secteur d'activité est obligatoire" })
  @Length(2, 100)
  secteurActivite?: string;

  // Droits attribués dès la création, pour INSTITUTION et ENTREPRISE seulement (contrôle de nature dans le service)
  @IsOptional()
  @IsArray()
  @ArrayUnique({ message: 'Les droits ne doivent pas être répétés' })
  @IsIn(CODES_DROITS_CONTRAT, { each: true, message: `Chaque droit doit être l'un des codes : ${CODES_DROITS_CONTRAT.join(', ')}` })
  codesDroits?: string[];
}
