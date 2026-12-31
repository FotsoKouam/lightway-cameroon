import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { CompteAuthentifie } from '../types/compte.types';

// Compte authentifié de la requête, placé par JwtAuthGuard (à utiliser derrière ce garde).
//   @Get() lister(@CompteCourant() compte: CompteAuthentifie) { ... }
// L'identifiant du compte vient toujours du jeton signé, jamais du corps ni de l'URL.
export const CompteCourant = createParamDecorator(
  (_donnees: unknown, contexte: ExecutionContext): CompteAuthentifie =>
    contexte.switchToHttp().getRequest<{ user: CompteAuthentifie }>().user,
);
