import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';

interface CorpsErreur {
  statusCode: number;
  message: string;
  error: string;
}

// Renvoie toutes les erreurs au format commun { statusCode, message, error }
@Catch()
export class FiltreExceptions implements ExceptionFilter {
  private readonly logger = new Logger(FiltreExceptions.name);

  // Nom imposé par l'interface ExceptionFilter de NestJS
  catch(exception: unknown, hote: ArgumentsHost): void {
    const reponse = hote.switchToHttp().getResponse();
    const corps = this.construireCorps(exception);
    reponse.status(corps.statusCode).json(corps);
  }

  // Transforme une exception en corps de réponse ; les erreurs inattendues sont masquées et journalisées
  private construireCorps(exception: unknown): CorpsErreur {
    if (exception instanceof HttpException) {
      const statusCode = exception.getStatus();
      const contenu = exception.getResponse();
      const erreurParDefaut = (HttpStatus[statusCode] as string | undefined) ?? 'Error';

      if (typeof contenu === 'string') {
        return { statusCode, message: contenu, error: erreurParDefaut };
      }
      const { message, error } = contenu as { message?: string | string[]; error?: string };
      return {
        statusCode,
        message: Array.isArray(message) ? message.join(' ; ') : (message ?? exception.message),
        error: error ?? erreurParDefaut,
      };
    }

    this.logger.error(exception instanceof Error ? exception.stack : String(exception));
    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Erreur interne du serveur',
      error: 'Internal Server Error',
    };
  }
}
