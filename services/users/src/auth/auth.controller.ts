import { Body, Controller, Headers, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { CompteApi } from '../common/compte.formateur';
import { AuthService, PaireJetons, ReponseSession } from './auth.service';
import { ConnexionDto } from './dto/connexion.dto';
import { InscriptionDto } from './dto/inscription.dto';
import { MotDePasseOublieDto } from './dto/mot-de-passe-oublie.dto';
import { RafraichissementDto } from './dto/rafraichissement.dto';
import { ReinitialisationDto } from './dto/reinitialisation.dto';

// Routes publiques d'authentification (security: [] dans le contrat d'API)
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // POST /api/auth/register : inscription (CU02) ; 201 avec le compte créé
  @Post('register')
  inscrire(@Body() dto: InscriptionDto): Promise<CompteApi> {
    return this.auth.inscrire(dto);
  }

  // POST /api/auth/login : connexion (CU01) ; 200 avec les jetons et le compte
  @Post('login')
  @HttpCode(HttpStatus.OK)
  connecter(@Body() dto: ConnexionDto, @Headers('user-agent') appareil?: string): Promise<ReponseSession> {
    return this.auth.connecter(dto, appareil);
  }

  // POST /api/auth/refresh : nouveau couple de jetons à partir du jeton de rafraîchissement
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  rafraichir(@Body() dto: RafraichissementDto): Promise<PaireJetons> {
    return this.auth.rafraichir(dto.refreshToken);
  }

  // POST /api/auth/logout : révoque le jeton de rafraîchissement fourni
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  deconnecter(@Body() dto: RafraichissementDto): Promise<void> {
    return this.auth.deconnecter(dto.refreshToken);
  }

  // POST /api/auth/forgot-password : demande d'un code de réinitialisation (hors contrat)
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  demanderReinitialisation(@Body() dto: MotDePasseOublieDto): Promise<{ message: string }> {
    return this.auth.demanderReinitialisation(dto);
  }

  // POST /api/auth/reset-password : nouveau mot de passe avec le code reçu (hors contrat)
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  reinitialiserMotDePasse(@Body() dto: ReinitialisationDto): Promise<{ message: string }> {
    return this.auth.reinitialiserMotDePasse(dto);
  }
}
