import { TransformFnParams } from 'class-transformer';

// Supprime les espaces au début et à la fin d'un texte
export const nettoyer = ({ value }: TransformFnParams) => (typeof value === 'string' ? value.trim() : value);

// Identifiant sans espaces et en minuscules, pour qu'il soit unique quelle que soit la saisie
export const normaliserIdentifiant = ({ value }: TransformFnParams) =>
  typeof value === 'string' ? value.trim().toLowerCase() : value;
