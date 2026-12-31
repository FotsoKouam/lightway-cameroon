import { HttpException, HttpStatus } from '@nestjs/common';

// Codes d'erreur du contrat d'API (schéma Erreur)
export enum CodeErreur {
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_CREDENTIALS = 'INVALID_CREDENTIALS',
  INVALID_CURRENT_PASSWORD = 'INVALID_CURRENT_PASSWORD',
  ACCOUNT_BLOCKED = 'ACCOUNT_BLOCKED',
  ACCOUNT_TEMPORARILY_LOCKED = 'ACCOUNT_TEMPORARILY_LOCKED',
  UNAUTHENTICATED = 'UNAUTHENTICATED',
  FORBIDDEN = 'FORBIDDEN',
  // 403 : consentement COLLECTE_POSITION absent, le mobile affiche l'écran de consentement
  CONSENTEMENT_REQUIS = 'CONSENTEMENT_REQUIS',
  NOT_FOUND = 'NOT_FOUND',
  CONFLICT = 'CONFLICT',
  // 429 : trop de requêtes en peu de temps pour ce compte (voir retryAfterSeconds)
  TOO_MANY_REQUESTS = 'TOO_MANY_REQUESTS',
  // Absent du contrat : réservé aux erreurs inattendues (500)
  INTERNAL_ERROR = 'INTERNAL_ERROR',
  // 503 : service extérieur indisponible (OSRM, service users…) ; le service reste en marche
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
}

export interface DetailErreur {
  champ: string;
  message: string;
}

// Corps de toute réponse d'erreur : { code, message, details?, retryAfterSeconds? }
export interface CorpsErreur {
  code: CodeErreur;
  message: string;
  details?: DetailErreur[];
  retryAfterSeconds?: number;
}

// 423 Locked (absent de l'enum HttpStatus de NestJS 10)
export const HTTP_VERROUILLE = 423;

// Exception portant directement le corps d'erreur du contrat
export class ErreurApi extends HttpException {
  constructor(
    statut: number,
    code: CodeErreur,
    message: string,
    complements: Pick<CorpsErreur, 'details' | 'retryAfterSeconds'> = {},
  ) {
    const corps: CorpsErreur = { code, message, ...complements };
    super(corps, statut);
  }
}

// Code d'erreur par défaut d'une exception NestJS selon son statut HTTP
export function codeParStatut(statut: number): CodeErreur {
  switch (statut) {
    case HttpStatus.UNAUTHORIZED:
      return CodeErreur.UNAUTHENTICATED;
    case HttpStatus.FORBIDDEN:
      return CodeErreur.FORBIDDEN;
    case HttpStatus.NOT_FOUND:
      return CodeErreur.NOT_FOUND;
    case HttpStatus.CONFLICT:
      return CodeErreur.CONFLICT;
    case HttpStatus.TOO_MANY_REQUESTS:
      return CodeErreur.TOO_MANY_REQUESTS;
    case HTTP_VERROUILLE:
      return CodeErreur.ACCOUNT_TEMPORARILY_LOCKED;
    case HttpStatus.SERVICE_UNAVAILABLE:
      return CodeErreur.SERVICE_UNAVAILABLE;
    default:
      // Toute autre erreur du client (JSON mal formé, corps trop gros…) est une donnée invalide
      return statut < 500 ? CodeErreur.VALIDATION_ERROR : CodeErreur.INTERNAL_ERROR;
  }
}
