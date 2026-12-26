import { NatureCompte, StatutCompte } from './compte-resume';

export interface CompteDetail {
  identifiant: string;
  nom: string;
  contact: string | null;
  nature: NatureCompte;
  statut: StatutCompte;
  statutCode: string;
  langue: string;
  dateCreation: string;
  reputation: number | null;
  organisation: { libelle: string; nom: string; type: string } | null;
  droits: string[];
}
