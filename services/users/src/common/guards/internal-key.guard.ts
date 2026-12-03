import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'crypto';

// En-tête X-Service-Key du contrat (Express met les noms d'en-tête en minuscules)
export const ENTETE_CLE_INTERNE = 'x-service-key';

// Protège les routes /internal/* appelées par les autres services (clé partagée INTERNAL_API_KEY)
@Injectable()
export class InternalKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  // Nom imposé par l'interface CanActivate de NestJS
  canActivate(contexte: ExecutionContext): boolean {
    const cleAttendue = this.config.get<string>('INTERNAL_API_KEY');
    if (!cleAttendue) {
      throw new ForbiddenException('Accès interne non configuré');
    }

    const cleRecue = contexte.switchToHttp().getRequest().headers[ENTETE_CLE_INTERNE];
    if (typeof cleRecue !== 'string' || !this.comparerCles(cleRecue, cleAttendue)) {
      throw new UnauthorizedException('Clé interne invalide');
    }
    return true;
  }

  // Compare deux clés en temps constant pour ne rien révéler par la durée de comparaison
  private comparerCles(a: string, b: string): boolean {
    const empreinteA = createHash('sha256').update(a).digest();
    const empreinteB = createHash('sha256').update(b).digest();
    return timingSafeEqual(empreinteA, empreinteB);
  }
}
