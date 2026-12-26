import { HttpErrorResponse } from '@angular/common/http';

interface CorpsErreur {
  code?: string;
  message?: string;
  details?: { champ: string; message: string }[];
  retryAfterSeconds?: number;
}

function corps(erreur: unknown): CorpsErreur {
  return erreur instanceof HttpErrorResponse && typeof erreur.error === 'object' && erreur.error !== null
    ? (erreur.error as CorpsErreur)
    : {};
}

export function codeErreur(erreur: unknown): string | undefined {
  return corps(erreur).code;
}

// Message lisible pour l'utilisateur, au format d'erreur commun des services
export function messageErreur(erreur: unknown, parDefaut = 'Une erreur est survenue. Réessayez.'): string {
  if (!(erreur instanceof HttpErrorResponse)) {
    return parDefaut;
  }
  if (erreur.status === 0) {
    return 'Impossible de joindre le serveur. Vérifiez votre connexion.';
  }
  const contenu = corps(erreur);
  if (contenu.code === 'ACCOUNT_TEMPORARILY_LOCKED' && contenu.retryAfterSeconds) {
    const minutes = Math.ceil(contenu.retryAfterSeconds / 60);
    return `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? 's' : ''}.`;
  }
  if (contenu.details?.length) {
    return contenu.details.map((detail) => detail.message).join(' ');
  }
  if (erreur.status >= 500) {
    return 'Le service est momentanément indisponible. Réessayez dans un instant.';
  }
  return contenu.message ?? parDefaut;
}

export function erreursParChamp(erreur: unknown): Record<string, string> {
  const resultat: Record<string, string> = {};
  for (const detail of corps(erreur).details ?? []) {
    resultat[detail.champ] ??= detail.message;
  }
  return resultat;
}
