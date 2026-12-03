import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CLE_DROITS } from '../decorators/droits.decorator';
import { CompteAuthentifie } from '../types/compte.types';

// Vérifie que le compte possède tous les droits indiqués par @Droits(...) ; à placer après JwtAuthGuard
@Injectable()
export class DroitGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  // Nom imposé par l'interface CanActivate de NestJS
  canActivate(contexte: ExecutionContext): boolean {
    const droitsRequis = this.reflector.getAllAndOverride<string[]>(CLE_DROITS, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (!droitsRequis || droitsRequis.length === 0) {
      return true;
    }

    const compte: CompteAuthentifie | undefined = contexte.switchToHttp().getRequest().user;
    if (!compte) {
      throw new UnauthorizedException('Authentification requise');
    }
    const manquants = droitsRequis.filter((droit) => !compte.droits.includes(droit));
    if (manquants.length > 0) {
      throw new ForbiddenException(`Droits insuffisants : ${manquants.join(', ')}`);
    }
    return true;
  }
}
