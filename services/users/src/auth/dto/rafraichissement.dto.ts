import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

// Corps de POST /auth/refresh et POST /auth/logout (schéma RefreshRequest du contrat)
export class RafraichissementDto {
  @IsString()
  @IsNotEmpty({ message: 'Le jeton de rafraîchissement est obligatoire' })
  @MaxLength(200)
  refreshToken: string;
}
