import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { codeParStatut, CodeErreur, CorpsErreur } from '../erreurs';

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
    if (!(exception instanceof HttpException)) {
      this.logger.error(exception instanceof Error ? exception.stack : String(exception));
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
