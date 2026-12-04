// Store en mémoire pour les données d'inscription multi-étapes
export type AccountType = 'UTILISATEUR' | 'CONDUCTEUR' | 'INSTITUTION' | 'ENTREPRISE';

interface SignupData {
  nature: AccountType;
  nom: string;
  identifiant: string;
  motDePasse: string;
  contact: string;
  langue: 'FR' | 'EN';
  consentementPosition: boolean;
}

let data: Partial<SignupData> = {};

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
