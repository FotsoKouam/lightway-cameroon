import { StatutConsentement } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, Max, Min } from 'class-validator';

// Corps de PUT /accounts/me/consents/{objet} (schéma ConsentementUpdate du contrat)
export class ConsentementUpdateDto {
  @IsEnum(StatutConsentement, { message: 'Le statut doit être ACCORDE ou RETIRE' })
  statut: StatutConsentement;

  // Obligatoire pour accorder PARTAGE_SCORE ; ce contrôle dépend de l'objet (paramètre de chemin), il est donc fait par le service
  @IsOptional()
  @IsInt({ message: "L'identifiant de l'entreprise doit être un entier" })
  @Min(1)
  @Max(2_147_483_647)
  entrepriseId?: number;
}
