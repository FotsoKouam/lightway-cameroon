import { Langue, NatureCompte, Prisma, StatutCompte } from '@prisma/client';

// Inclusion Prisma pour charger un compte avec ses droits
export const INCLURE_DROITS = {
  droits: { include: { droit: true } },
} satisfies Prisma.CompteInclude;

export type CompteAvecDroits = Prisma.CompteGetPayload<{ include: typeof INCLURE_DROITS }>;

// Statuts qui autorisent l'utilisation d'une session déjà ouverte.
// BLOQUE_TEMPORAIREMENT est accepté : ce blocage vise les essais de mot de passe,
// pas l'appareil déjà authentifié.
export const STATUTS_SESSION_AUTORISES: StatutCompte[] = [
  StatutCompte.ACTIF,
  StatutCompte.EN_ATTENTE_DROITS,
  StatutCompte.BLOQUE_TEMPORAIREMENT,
];

// Contenu du jeton d'accès (JWT), lu aussi par les autres services
export interface ContenuJeton {
  sub: string;
  sid: string;
  nature: NatureCompte;
  droits: string[];
  langue: Langue;
}

// Compte placé dans la requête par JwtAuthGuard
export interface CompteAuthentifie {
  id: string;
  sessionId: string;
  nature: NatureCompte;
  statut: StatutCompte;
  langue: Langue;
  droits: string[];
}
