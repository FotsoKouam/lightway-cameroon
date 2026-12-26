export type TypeOperation = 'droits' | 'blocage' | 'creation' | 'verrouillage' | 'connexion';

export interface OperationJournal {
  id: number;
  type: TypeOperation;
  titre: string;
  detail: string;
  auteur: string;
  date: string;
}
