import { CouleurPastille } from '../models/couleur-pastille';
import { NomIcone } from '../models/nom-icone';
import { TypeOperation } from '../models/operation-journal';

const ICONES: Record<TypeOperation, NomIcone> = {
  droits: 'coche',
  blocage: 'cadenas',
  creation: 'plus',
  verrouillage: 'exclamation',
  connexion: 'fleche',
};

const COULEURS: Record<TypeOperation, CouleurPastille> = {
  droits: 'vert',
  blocage: 'rouge',
  creation: 'bleu',
  verrouillage: 'orange',
  connexion: 'gris',
};

export function iconeOperation(type: TypeOperation): NomIcone {
  return ICONES[type];
}

export function couleurOperation(type: TypeOperation): CouleurPastille {
  return COULEURS[type];
}