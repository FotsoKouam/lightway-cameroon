import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { CompteAuthentifie } from '../types/compte.types';

// Injecte dans un paramètre le compte authentifié par JwtAuthGuard
export const CompteConnecte = createParamDecorator(
  (_donnees: unknown, contexte: ExecutionContext): CompteAuthentifie =>
    contexte.switchToHttp().getRequest().user,
);
