import { TransformFnParams } from 'class-transformer';

// Supprime les espaces au début et à la fin d'un texte
export const nettoyer = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);

const CARACTERES_TELEPHONE = /^\+?[\d\s.()-]+$/;

// Numéro camerounais (9 chiffres commençant par 6 ou 2) au format +237XXXXXXXXX, ou null.
// Accepte « 6 99 12 34 56 », « 699-12-34-56 », « 237699123456 », « 00237699123456 », « +237 699… »
export function normaliserTelephone(valeur: string): string | null {
  if (!CARACTERES_TELEPHONE.test(valeur)) {
    return null;
  }
  let chiffres = valeur.replace(/\D/g, '');
  if (chiffres.startsWith('00237')) {
    chiffres = chiffres.slice(5);
  } else if (chiffres.startsWith('237') && chiffres.length === 12) {
    chiffres = chiffres.slice(3);
  }
  return /^[26]\d{8}$/.test(chiffres) ? `+237${chiffres}` : null;
}

// Un même compte doit être retrouvé quelle que soit la saisie :
// téléphone au format international, tout le reste (e-mail, identifiant administrateur) en minuscules
export const normaliserIdentifiant = ({ value }: TransformFnParams) => {
  if (typeof value !== 'string') {
    return value;
  }
  const texte = value.trim();
  return normaliserTelephone(texte) ?? texte.toLowerCase();
};
