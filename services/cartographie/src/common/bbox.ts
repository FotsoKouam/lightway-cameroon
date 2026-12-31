import { registerDecorator, ValidationOptions } from 'class-validator';
import { Bbox } from './types/geo.types';

const NOMBRE = /^-?\d+(\.\d+)?$/;

// Lit ?bbox=ouest,sud,est,nord (degrés décimaux, ordre GeoJSON).
// null si le texte n'est pas un rectangle valide : 4 nombres, longitudes de -180 à 180,
// latitudes de -90 à 90, ouest < est et sud < nord.
export function analyserBbox(texte: unknown): Bbox | null {
  if (typeof texte !== 'string') return null;
  const parties = texte.split(',').map((partie) => partie.trim());
  if (parties.length !== 4 || !parties.every((partie) => NOMBRE.test(partie))) return null;

  const [ouest, sud, est, nord] = parties.map(Number);
  const longitudesValides = ouest >= -180 && est <= 180 && ouest < est;
  const latitudesValides = sud >= -90 && nord <= 90 && sud < nord;
  return longitudesValides && latitudesValides ? { ouest, sud, est, nord } : null;
}

// Validation d'un paramètre bbox dans un DTO (le texte reste un texte : on le convertit
// ensuite avec analyserBbox)
export function EstBbox(options?: ValidationOptions): PropertyDecorator {
  return (cible: object, propriete: string | symbol) =>
    registerDecorator({
      name: 'estBbox',
      target: cible.constructor,
      propertyName: propriete as string,
      options: {
        message: `${String(propriete)} doit valoir ouest,sud,est,nord (longitudes de -180 à 180, latitudes de -90 à 90, ouest < est, sud < nord)`,
        ...options,
      },
      validator: { validate: (valeur: unknown) => analyserBbox(valeur) !== null },
    });
}
