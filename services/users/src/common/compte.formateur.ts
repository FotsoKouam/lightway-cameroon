import { Langue, NatureCompte, StatutCompte } from '@prisma/client';
import { CompteAvecDroits, CompteComplet } from './types/compte.types';

// Schéma DroitAcces du contrat
export interface DroitApi {
  idDroit: number;
  code: string;
  libelle: string;
}

// Schéma Compte du contrat (jamais le mot de passe haché ni les champs techniques)
export interface CompteApi {
  idCompte: number;
  identifiant: string;
  nom: string;
  contact: string | null;
  nature: NatureCompte;
  langue: Langue;
  statut: StatutCompte;
  dateCreation: string;
  reputation: number | null;
  nomInstitution: string | null;
  typeInstitution: string | null;
  raisonSociale: string | null;
  secteurActivite: string | null;
  droits: DroitApi[];
}

const NATURES_AVEC_REPUTATION: NatureCompte[] = [NatureCompte.UTILISATEUR, NatureCompte.CONDUCTEUR];

// Codes des droits d'un compte, tels qu'ils sont placés dans le jeton d'accès
export function codesDroits(compte: CompteAvecDroits): string[] {
  return compte.droits.map((lien) => lien.droit.code);
}

// Met un compte au format du contrat
export function formaterCompte(compte: CompteComplet): CompteApi {
  return {
    idCompte: compte.id,
    identifiant: compte.identifiant,
    nom: compte.nom,
    contact: compte.contact,
    nature: compte.nature,
    langue: compte.langue,
    statut: compte.statut,
    dateCreation: compte.dateCreation.toISOString(),
    reputation: NATURES_AVEC_REPUTATION.includes(compte.nature) ? compte.reputation : null,
    nomInstitution: compte.institution?.nomInstitution ?? null,
    typeInstitution: compte.institution?.typeInstitution ?? null,
    raisonSociale: compte.entreprise?.raisonSociale ?? null,
    secteurActivite: compte.entreprise?.secteurActivite ?? null,
    droits: compte.droits.map(({ droit }) => ({ idDroit: droit.id, code: droit.code, libelle: droit.libelle })),
  };
}
