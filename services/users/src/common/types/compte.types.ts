import { Langue, NatureCompte, Prisma, StatutCompte } from '@prisma/client';

// Inclusion Prisma pour charger un compte avec ses droits
export const INCLURE_DROITS = {
  droits: { include: { droit: true } },
} satisfies Prisma.CompteInclude;

export type CompteAvecDroits = Prisma.CompteGetPayload<{ include: typeof INCLURE_DROITS }>;

// Inclusion Prisma pour renvoyer un compte complet (schéma Compte du contrat)
export const INCLURE_COMPTE = {
  ...INCLURE_DROITS,
  institution: true,
  entreprise: true,
} satisfies Prisma.CompteInclude;

export type CompteComplet = Prisma.CompteGetPayload<{ include: typeof INCLURE_COMPTE }>;

// Statuts qui autorisent l'utilisation d'une session déjà ouverte.
// BLOQUE_TEMPORAIREMENT est accepté : ce blocage vise les essais de mot de passe,
// pas l'appareil déjà authentifié.
export const STATUTS_SESSION_AUTORISES: StatutCompte[] = [
  StatutCompte.ACTIF,
  StatutCompte.EN_ATTENTE_DROITS,
  StatutCompte.BLOQUE_TEMPORAIREMENT,
];

// Contenu du jeton d'accès (JWT), lu aussi par les autres services.
// sub est une chaîne (norme JWT) contenant l'identifiant numérique du compte.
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
  statut: StatutCompte;
  langue: Langue;
  droits: string[];
}
