import { EvenementLightWay, ORIGINE_EVENEMENT_RECU, TypeEvenementRecu, VERSION_FORMAT_EVENEMENT } from './evenements.types';

export type EvenementRecu = EvenementLightWay<Record<string, unknown>> & { type: TypeEvenementRecu };

// Résultat de la lecture d'un message Redis : l'événement, ou la raison du refus (pour les logs)
export type LectureEvenement = { evenement: EvenementRecu } | { refus: string };

const LONGUEUR_ID_MAX = 100;

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

// Vérifie qu'un message reçu sur un canal est une enveloppe LightWay complète, d'un type que
// la cartographie traite, publiée sur le canal et par le service attendus.
// Ne lève jamais d'erreur : un message mal formé est refusé, avec sa raison.
export function lireEvenement(canal: string, message: string): LectureEvenement {
  let brut: unknown;
  try {
    brut = JSON.parse(message);
  } catch {
    return { refus: 'message illisible (JSON invalide)' };
  }
  if (!estObjet(brut)) return { refus: 'message illisible (objet attendu)' };

  const { id, type, source, date, version, donnees } = brut;
  if (typeof id !== 'string' || id.length === 0 || id.length > LONGUEUR_ID_MAX) {
    return { refus: 'id absent ou invalide' };
  }
  if (typeof type !== 'string' || !Object.prototype.hasOwnProperty.call(ORIGINE_EVENEMENT_RECU, type)) {
    return { refus: `type non traité (${String(type)})` };
  }
  const origine = ORIGINE_EVENEMENT_RECU[type as TypeEvenementRecu];
  if (canal !== origine.canal) return { refus: `type ${type} inattendu sur le canal ${canal}` };
  if (source !== origine.source) return { refus: `source inattendue (${String(source)})` };
  if (typeof date !== 'string' || Number.isNaN(Date.parse(date))) return { refus: 'date absente ou invalide' };
  if (version !== VERSION_FORMAT_EVENEMENT) return { refus: `version non gérée (${String(version)})` };
  if (!estObjet(donnees)) return { refus: 'donnees absentes (objet attendu)' };

  return {
    evenement: { id, type: type as TypeEvenementRecu, source: origine.source, date, version, donnees },
  };
}
