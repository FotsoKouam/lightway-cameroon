// Données de l'inscription, conservées en mémoire entre les étapes
import type { Langue } from '../services/api';

export type AccountType = 'UTILISATEUR' | 'CONDUCTEUR' | 'INSTITUTION' | 'ENTREPRISE';
export type ModeIdentifiant = 'telephone' | 'email';

export interface SignupData {
  nature: AccountType;
  nom: string;
  modeIdentifiant: ModeIdentifiant;
  // Téléphone au format +237XXXXXXXXX ou e-mail : sert d'identifiant de connexion
  identifiant: string;
  motDePasse: string;
  langue: Langue;
  nomInstitution: string;
  typeInstitution: string;
  raisonSociale: string;
  secteurActivite: string;
}

let data: Partial<SignupData> = {};

export const NATURES_ORGANISATION: AccountType[] = ['INSTITUTION', 'ENTREPRISE'];

export function estOrganisation(nature: AccountType | undefined): boolean {
  return nature !== undefined && NATURES_ORGANISATION.includes(nature);
}

export const signupStore = {
  set<K extends keyof SignupData>(key: K, value: SignupData[K]) {
    data[key] = value;
  },
  get<K extends keyof SignupData>(key: K): SignupData[K] | undefined {
    return data[key] as SignupData[K] | undefined;
  },
  getData(): Partial<SignupData> {
    return { ...data };
  },
  reset() {
    data = {};
  },
};
