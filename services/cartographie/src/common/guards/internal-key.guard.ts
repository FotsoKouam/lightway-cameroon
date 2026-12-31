import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'crypto';
import { CodeErreur, ErreurApi } from '../erreurs';

// En-tête X-Service-Key du contrat (Express met les noms d'en-tête en minuscules)
export const ENTETE_CLE_INTERNE = 'x-service-key';

// Protège les routes /api/internal/* appelées par les autres services (clé partagée
// INTERNAL_API_KEY). Même convention que le service users.
@Injectable()
export class InternalKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(contexte: ExecutionContext): boolean {
    const cleAttendue = this.config.get<string>('INTERNAL_API_KEY');
    if (!cleAttendue) {
      // Hors production la variable est facultative : sans elle, les routes internes sont fermées
      throw new ErreurApi(HttpStatus.FORBIDDEN, CodeErreur.FORBIDDEN, 'Accès interne non configuré');
    }

    const cleRecue = contexte.switchToHttp().getRequest().headers[ENTETE_CLE_INTERNE];
    if (typeof cleRecue !== 'string' || !comparerCles(cleRecue, cleAttendue)) {
      throw new ErreurApi(HttpStatus.UNAUTHORIZED, CodeErreur.UNAUTHENTICATED, 'Clé de service invalide');
    }
    return true;
  }
}

// Compare deux clés en temps constant (empreintes de même longueur) pour ne rien révéler
// par la durée de la comparaison
function comparerCles(a: string, b: string): boolean {
  const empreinteA = createHash('sha256').update(a).digest();
  const empreinteB = createHash('sha256').update(b).digest();
  return timingSafeEqual(empreinteA, empreinteB);
}
