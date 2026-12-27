import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { CompteAuthentifie } from '../types/compte.types';

// Réserve une route aux administrateurs ; à placer après JwtAuthGuard :
// @UseGuards(JwtAuthGuard, AdminGuard)
@Injectable()
export class AdminGuard implements CanActivate {
  // Nom imposé par l'interface CanActivate de NestJS
  canActivate(contexte: ExecutionContext): boolean {
    const compte: CompteAuthentifie | undefined = contexte.switchToHttp().getRequest().user;
    if (!compte) {
      throw new UnauthorizedException('Authentification requise');
    }
    if (compte.nature !== 'ADMINISTRATEUR') {
      throw new ForbiddenException('Action réservée aux administrateurs');
    }
    return true;
  }
}
