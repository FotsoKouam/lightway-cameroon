import { StatutCompte } from '@prisma/client';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

const STATUTS_MODIFIABLES = [StatutCompte.ACTIF, StatutCompte.BLOQUE] as const;

export class ModifierStatutDto {
  @IsIn(STATUTS_MODIFIABLES, { message: 'Le statut doit être ACTIF ou BLOQUE' })
  statut: (typeof STATUTS_MODIFIABLES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(255)
  motif?: string;
}
