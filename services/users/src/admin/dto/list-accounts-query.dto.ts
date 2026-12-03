import { NatureCompte, StatutCompte } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { nettoyer } from '../../auth/dto/transformations';

// Statuts du contrat (schéma StatutCompte) : SUPPRIME, propre au schéma de base, n'est pas exposé
export const STATUTS_CONTRAT: StatutCompte[] = [
  StatutCompte.ACTIF,
  StatutCompte.EN_ATTENTE_DROITS,
  StatutCompte.BLOQUE_TEMPORAIREMENT,
  StatutCompte.BLOQUE,
];

// Paramètres de GET /admin/accounts : filtres et pagination (parameters Page et PageSize du contrat)
export class ListAccountsQueryDto {
  @IsOptional()
  @IsEnum(NatureCompte, { message: 'La nature doit être UTILISATEUR, CONDUCTEUR, ADMINISTRATEUR, INSTITUTION ou ENTREPRISE' })
  nature?: NatureCompte;

  @IsOptional()
  @IsIn(STATUTS_CONTRAT, { message: `Le statut doit être l'une des valeurs : ${STATUTS_CONTRAT.join(', ')}` })
  statut?: StatutCompte;

  // Recherche sur l'identifiant ou le nom
  @IsOptional()
  @Transform(nettoyer)
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'La page doit être un entier' })
  @Min(1)
  // Plafond de prudence : évite un décalage (skip) démesuré côté base
  @Max(1_000_000)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'pageSize doit être un entier' })
  @Min(1)
  @Max(100)
  pageSize?: number;
}
