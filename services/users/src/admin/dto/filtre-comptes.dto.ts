import { NatureCompte, StatutCompte } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class FiltreComptesDto {
  @IsOptional()
  @IsEnum(StatutCompte)
  statut?: StatutCompte;

  @IsOptional()
  @IsEnum(NatureCompte)
  nature?: NatureCompte;

  @IsOptional()
  @IsString()
  recherche?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limite?: number = 50;
}
