export type NatureCompte = 'Utilisateur' | 'Conducteur' | 'Institution' | 'Entreprise' | 'Administrateur';
export type StatutCompte = 'Actif' | 'En attente de droits' | 'Bloqué';
export type FiltreComptes = 'tous' | 'attente' | 'bloques';
export type TypeAction = 'bloquer' | 'attribuer' | 'debloquer' | 'detail';

export interface CompteResume {
  identifiant: string;
  nom: string;
  detail: string;
  nature: NatureCompte;
  statut: StatutCompte;
}

export interface ActionCompte {
  type: TypeAction;
  libelle: string;
  variante: 'contour' | 'danger';
}

export interface DemandeAction {
  compte: CompteResume;
  type: TypeAction;
}