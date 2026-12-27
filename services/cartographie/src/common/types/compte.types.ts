// Types partagés avec le service users (contrat du jeton d'accès).
// Ce service n'a pas accès à la base users : il se fie au contenu du jeton signé.

export type NatureCompte = 'UTILISATEUR' | 'CONDUCTEUR' | 'INSTITUTION' | 'ENTREPRISE' | 'ADMINISTRATEUR';
export type Langue = 'FR' | 'EN';

// Contenu du jeton d'accès émis par users (sub = identifiant numérique du compte, en chaîne)
export interface ContenuJeton {
  sub: string;
  sid: number;
  nature: NatureCompte;
  droits: string[];
  langue: Langue;
}

// Compte placé dans la requête par JwtAuthGuard
export interface CompteAuthentifie {
  id: number;
  sessionId: number;
  nature: NatureCompte;
  droits: string[];
  langue: Langue;
}
