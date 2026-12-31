import { HttpStatus, ValidationError, ValidationPipe } from '@nestjs/common';
import { CodeErreur, DetailErreur, ErreurApi } from './erreurs';

// Aplatit les erreurs de class-validator en { champ, message }, y compris pour les objets imbriqués
export function extraireDetails(erreurs: ValidationError[], parent = ''): DetailErreur[] {
  return erreurs.flatMap((erreur) => {
    const champ = parent ? `${parent}.${erreur.property}` : erreur.property;
    const details = Object.values(erreur.constraints ?? {}).map((message) => ({ champ, message }));
    return [...details, ...extraireDetails(erreur.children ?? [], champ)];
  });
}

// Pipe de validation global : 400 VALIDATION_ERROR avec le détail de chaque champ invalide
export function creerPipeValidation(): ValidationPipe {
  return new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    // Un seul message par champ : la première règle non respectée
    stopAtFirstError: true,
    exceptionFactory: (erreurs) =>
      new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, 'Des champs sont invalides.', {
        details: extraireDetails(erreurs),
      }),
  });
}
