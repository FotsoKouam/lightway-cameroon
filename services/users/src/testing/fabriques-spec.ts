import { Langue, NatureCompte, StatutCompte } from '@prisma/client';
import { hacherMotDePasse } from '../common/mot-de-passe';
import { CompteAuthentifie } from '../common/types/compte.types';

// Outils partagés par les tests du lot « utilisateurs » (comptes, consentements, administration).
// Le nom finit par « -spec.ts » : Jest ne le lance pas comme test et le build l'exclut.

export const MOT_DE_PASSE = 'MotDePasse123';

let hache: string | undefined;

// Haché du mot de passe de test, calculé une seule fois (bcrypt est volontairement lent)
export async function hacheDeTest(): Promise<string> {
  hache ??= await hacherMotDePasse(MOT_DE_PASSE);
  return hache;
}

// Compte complet tel que Prisma le renvoie (avec droits, institution et entreprise)
export function creerCompte(surcharge: Record<string, unknown> = {}) {
  return {
    id: 5,
    identifiant: 'jean',
    motDePasseHache: 'haché-de-test',
    nom: 'Jean',
    contact: '+237670000000',
    nature: NatureCompte.CONDUCTEUR,
    langue: Langue.FR,
    statut: StatutCompte.ACTIF,
    nbEchecsConnexion: 0,
    bloqueJusquA: null,
    motifBlocage: null,
    derniereConnexion: null,
    dateSuppression: null,
    reputation: 0,
    dateCreation: new Date('2026-12-01T10:00:00.000Z'),
    dateModification: new Date('2026-12-01T10:00:00.000Z'),
    droits: [],
    institution: null,
    entreprise: null,
    ...surcharge,
  } as any;
}

// Compte authentifié, tel que JwtAuthGuard le place dans la requête
export function creerMoi(surcharge: Partial<CompteAuthentifie> = {}): CompteAuthentifie {
  return {
    id: 5,
    sessionId: 1,
    nature: NatureCompte.CONDUCTEUR,
    statut: StatutCompte.ACTIF,
    langue: Langue.FR,
    droits: [],
    ...surcharge,
  };
}

// Faux PrismaService : chaque méthode est un jest.fn() ; $transaction exécute son callback sur ce même faux client
export function creerPrismaFactice(): any {
  const prisma: any = {
    compte: {
      findUnique: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
    },
    session: { findUnique: jest.fn(), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    consentement: {
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    entreprise: { findUnique: jest.fn() },
    droitAcces: { findMany: jest.fn().mockResolvedValue([]) },
    journalOperation: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((arg: unknown) =>
    typeof arg === 'function' ? arg(prisma) : Promise.all(arg as Promise<unknown>[]),
  );
  return prisma;
}

// Capture l'erreur levée par une promesse (échoue si elle réussit)
export async function erreurDe(promesse: Promise<unknown>): Promise<any> {
  return promesse.then(
    () => {
      throw new Error('Une erreur était attendue');
    },
    (erreur) => erreur,
  );
}
