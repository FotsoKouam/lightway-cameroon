import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { codeParStatut, CodeErreur, CorpsErreur } from '../erreurs';
import { idRequeteCourante } from '../id-requete';

const DELAI_REESSAI_BASE_S = 5;

// « [id de requête] » en tête des logs d'erreur, pour retrouver la requête de l'usager
const prefixe = () => {
  const id = idRequeteCourante();
  return id ? `[${id}] ` : '';
};

// Codes Prisma d'une base injoignable, d'un délai dépassé ou d'un pool de connexions saturé
// (Neon en veille, coupure réseau…) : https://www.prisma.io/docs/orm/reference/error-reference
const CODES_BASE_INDISPONIBLE = new Set(['P1001', 'P1002', 'P1008', 'P1017', 'P2024']);

export function estBaseIndisponible(exception: unknown): boolean {
  if (exception instanceof Prisma.PrismaClientInitializationError) return true;
  return exception instanceof Prisma.PrismaClientKnownRequestError && CODES_BASE_INDISPONIBLE.has(exception.code);
}

// Erreurs de body-parser qui arrivent brutes au filtre (corps trop volumineux…) : elles
// portent un statut 4xx et un type. Message en français, sans le détail technique.
// (Le JSON mal formé est déjà converti en 400 par NestJS.)
const MESSAGES_CORPS: Record<string, string> = {
  'entity.too.large': 'Le corps de la requête est trop volumineux.',
  'entity.parse.failed': 'Le corps de la requête n’est pas un JSON valide.',
};

function erreurCorpsRequete(exception: unknown): { statut: number; corps: CorpsErreur } | null {
  if (typeof exception !== 'object' || exception === null) return null;
  const { status, type } = exception as { status?: unknown; type?: unknown };
  if (typeof status !== 'number' || status < 400 || status >= 500 || typeof type !== 'string') return null;
  return {
    statut: status,
    corps: { code: CodeErreur.VALIDATION_ERROR, message: MESSAGES_CORPS[type] ?? 'Corps de la requête invalide.' },
  };
}

// Renvoie toutes les erreurs au format du contrat : { code, message, details?, retryAfterSeconds? }
@Catch()
export class FiltreExceptions implements ExceptionFilter {
  private readonly logger = new Logger(FiltreExceptions.name);

  // Nom imposé par l'interface ExceptionFilter de NestJS
  catch(exception: unknown, hote: ArgumentsHost): void {
    const reponse = hote.switchToHttp().getResponse();
    const { statut, corps } = this.construireReponse(exception);
    if (corps.retryAfterSeconds !== undefined) {
      reponse.setHeader('Retry-After', String(corps.retryAfterSeconds));
    }
    reponse.status(statut).json(corps);
  }

  // Transforme une exception en statut et corps ; les erreurs inattendues sont masquées et journalisées
  construireReponse(exception: unknown): { statut: number; corps: CorpsErreur } {
    // Base injoignable ou saturée : panne passagère, pas une erreur du code
    if (estBaseIndisponible(exception)) {
      this.logger.warn(`${prefixe()}Base de données indisponible : ${(exception as Error).message.trim().split('\n').pop()}`);
      return {
        statut: HttpStatus.SERVICE_UNAVAILABLE,
        corps: {
          code: CodeErreur.SERVICE_UNAVAILABLE,
          message: 'Service momentanément indisponible, réessayez dans quelques secondes.',
          retryAfterSeconds: DELAI_REESSAI_BASE_S,
        },
      };
    }

    // Corps refusé par l'analyseur JSON d'Express (avant NestJS) : erreur du client
    const corpsRefuse = erreurCorpsRequete(exception);
    if (corpsRefuse) return corpsRefuse;

    if (!(exception instanceof HttpException)) {
      this.logger.error(`${prefixe()}${exception instanceof Error ? exception.stack : String(exception)}`);
      return {
        statut: HttpStatus.INTERNAL_SERVER_ERROR,
        corps: { code: CodeErreur.INTERNAL_ERROR, message: 'Erreur interne du serveur' },
      };
    }

    const statut = exception.getStatus();
    const contenu = exception.getResponse();

    // Exception déjà au format du contrat (ErreurApi)
    if (typeof contenu === 'object' && contenu !== null && 'code' in contenu) {
      return { statut, corps: contenu as CorpsErreur };
    }

    // Exception standard de NestJS : on garde le message et on déduit le code du statut
    const message =
      typeof contenu === 'string' ? contenu : (contenu as { message?: string | string[] }).message ?? exception.message;
    return {
      statut,
      corps: { code: codeParStatut(statut), message: Array.isArray(message) ? message.join(' ; ') : message },
    };
  }
}
