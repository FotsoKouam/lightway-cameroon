import { NatureCompte } from '@prisma/client';
import { DetailErreur } from '../common/erreurs';

// Catalogue des droits d'accès du contrat (schéma CodeDroit). Il doit être le même, code pour code,
// que celui créé par le seed (prisma/seed.ts) : un droit absent de la base est refusé à la création d'un compte.
export const CODES_DROITS_CONTRAT = [
  'TRANSMETTRE_DONNEES_OFFICIELLES',
  'CONSULTER_SCORES_CONDUCTEURS',
  'CONSULTER_STATISTIQUES_NATIONALES',
] as const;

export type CodeDroitContrat = (typeof CODES_DROITS_CONTRAT)[number];

// Droits attribuables par nature : un droit attribué à une autre nature est une erreur 400 (contrat)
const DROITS_PAR_NATURE: Partial<Record<NatureCompte, readonly CodeDroitContrat[]>> = {
  [NatureCompte.INSTITUTION]: ['TRANSMETTRE_DONNEES_OFFICIELLES'],
  [NatureCompte.ENTREPRISE]: ['CONSULTER_SCORES_CONDUCTEURS', 'CONSULTER_STATISTIQUES_NATIONALES'],
};

// Natures qui peuvent recevoir des droits
export const NATURES_AVEC_DROITS: NatureCompte[] = [NatureCompte.INSTITUTION, NatureCompte.ENTREPRISE];

// Détails d'erreur pour les droits qui ne conviennent pas à la nature du compte
export function droitsInadaptes(nature: NatureCompte, codes: readonly string[]): DetailErreur[] {
  if (codes.length === 0) {
    return [];
  }
  const permis: readonly string[] = DROITS_PAR_NATURE[nature] ?? [];
  if (permis.length === 0) {
    return [{ champ: 'codesDroits', message: `Un compte ${nature} ne peut pas recevoir de droits` }];
  }
  return codes
    .filter((code) => !permis.includes(code))
    .map((code) => ({ champ: 'codesDroits', message: `Le droit ${code} ne peut pas être attribué à un compte ${nature}` }));
}
