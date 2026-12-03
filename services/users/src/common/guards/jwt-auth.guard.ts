import { Injectable, UnauthorizedException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// Exige un jeton d'accès valide ; le compte est vérifié par JwtStrategy
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  // Remplace l'erreur anglaise par défaut de Passport (nom imposé par Passport)
  handleRequest<T>(erreur: unknown, compte: T): T {
    if (erreur) {
      throw erreur;
    }
    if (!compte) {
      throw new UnauthorizedException('Authentification requise.');
    }
    return compte;
  }
}
