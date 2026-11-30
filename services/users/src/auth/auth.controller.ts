import { Body, Controller, Headers, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { CompteConnecte } from '../common/decorators/compte-connecte.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CompteAuthentifie } from '../common/types/compte.types';
import { AuthService, ReponseConnexion } from './auth.service';
import { ConnexionDto } from './dto/connexion.dto';
import { InscriptionDto } from './dto/inscription.dto';
import { MotDePasseOublieDto } from './dto/mot-de-passe-oublie.dto';
import { RafraichissementDto } from './dto/rafraichissement.dto';
import { ReinitialisationDto } from './dto/reinitialisation.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // POST /api/auth/register : inscription (CU02)
  @Post('register')
  inscrire(@Body() dto: InscriptionDto, @Headers('user-agent') appareil?: string): Promise<ReponseConnexion> {
    return this.auth.inscrire(dto, appareil);
  }

  // POST /api/auth/login : connexion (CU01)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  connecter(@Body() dto: ConnexionDto, @Headers('user-agent') appareil?: string): Promise<ReponseConnexion> {
    return this.auth.connecter(dto, appareil);
  }

  // POST /api/auth/refresh : nouveau jeton d'accès à partir du jeton de rafraîchissement
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  rafraichir(@Body() dto: RafraichissementDto): Promise<ReponseConnexion> {
    return this.auth.rafraichir(dto.jetonRafraichissement);
  }

  // POST /api/auth/logout : ferme la session de l'appareil
  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  deconnecter(@CompteConnecte() compte: CompteAuthentifie): Promise<void> {
    return this.auth.deconnecter(compte);
  }

  // POST /api/auth/forgot-password : demande d'un code de réinitialisation
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  demanderReinitialisation(@Body() dto: MotDePasseOublieDto): Promise<{ message: string }> {
    return this.auth.demanderReinitialisation(dto);
  }

  // POST /api/auth/reset-password : nouveau mot de passe avec le code reçu
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  reinitialiserMotDePasse(@Body() dto: ReinitialisationDto): Promise<{ message: string }> {
    return this.auth.reinitialiserMotDePasse(dto);
  }
}
