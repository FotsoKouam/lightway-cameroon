// Erreur levée par le client API : { status, code, message, details } au format du contrat
export interface ErreurApi {
  status: number;
  code?: string;
  message?: string;
  details?: { champ: string; message: string }[];
  retryAfterSeconds?: number;
}

export function estErreurApi(erreur: unknown): erreur is ErreurApi {
  return typeof erreur === 'object' && erreur !== null && 'status' in erreur;
}

export function messageErreur(erreur: unknown, parDefaut = 'Une erreur est survenue. Réessayez.'): string {
  if (!estErreurApi(erreur)) {
    return parDefaut;
  }
  if (erreur.status === 0) {
    return 'Impossible de joindre le serveur. Vérifiez votre connexion internet.';
  }
  if (erreur.code === 'ACCOUNT_TEMPORARILY_LOCKED' && erreur.retryAfterSeconds) {
    const minutes = Math.ceil(erreur.retryAfterSeconds / 60);
    return `Trop de tentatives. Réessayez dans ${minutes} minute${minutes > 1 ? 's' : ''}.`;
  }
  if (erreur.details?.length) {
    return erreur.details.map((detail) => detail.message).join('\n');
  }
  if (erreur.status >= 500) {
    return 'Le service est momentanément indisponible. Réessayez dans un instant.';
  }
  return erreur.message ?? parDefaut;
}

export function erreursParChamp(erreur: unknown): Record<string, string> {
  if (!estErreurApi(erreur) || !erreur.details) {
    return {};
  }
  const resultat: Record<string, string> = {};
  for (const detail of erreur.details) {
    resultat[detail.champ] ??= detail.message;
  }
  return resultat;
}
