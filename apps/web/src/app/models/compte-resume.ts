export type NatureCompte = 'Utilisateur' | 'Conducteur' | 'Institution' | 'Entreprise' | 'Administrateur';
export type StatutCompte = 'Actif' | 'En attente' | 'Bloqué' | 'Verrouillé';
export type FiltreComptes = 'tous' | 'attente' | 'bloques';
export type TypeAction = 'bloquer' | 'valider' | 'debloquer' | 'detail';

export interface CompteResume {
  identifiant: string;
  nom: string;
  detail: string;
  nature: NatureCompte;
  statut: StatutCompte;
  dateCreation: string;
}

export interface ActionCompte {
  type: TypeAction;
  libelle: string;
  variante: 'contour' | 'danger' | 'plein';
}

export interface DemandeAction {
  compte: CompteResume;
  type: TypeAction;
}
