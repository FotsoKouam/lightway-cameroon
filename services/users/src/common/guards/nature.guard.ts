import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { NatureCompte } from '@prisma/client';
import { CLE_NATURES } from '../decorators/natures.decorator';
import { CompteAuthentifie } from '../types/compte.types';

// Vérifie la nature du compte indiquée par @Natures(...) ; à placer après JwtAuthGuard
@Injectable()
export class NatureGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  // Nom imposé par l'interface CanActivate de NestJS
  canActivate(contexte: ExecutionContext): boolean {
    const natures = this.reflector.getAllAndOverride<NatureCompte[]>(CLE_NATURES, [
      contexte.getHandler(),
      contexte.getClass(),
    ]);
    if (!natures || natures.length === 0) {
      return true;
    }

    const compte: CompteAuthentifie | undefined = contexte.switchToHttp().getRequest().user;
    if (!compte) {
      throw new UnauthorizedException('Authentification requise');
    }
    if (!natures.includes(compte.nature)) {
      throw new ForbiddenException("Ce type de compte n'a pas accès à cette ressource");
    }
    return true;
  }
}
