import { randomUUID } from 'crypto';

// Format des événements échangés par Redis entre les services de LightWay Cameroon.
// Description complète et exemples : docs/evenements-carto.md.

export const VERSION_FORMAT_EVENEMENT = 1;

// Événements publiés par la cartographie
export type TypeEvenementPublie =
  | 'point-routier.cree'
  | 'point-routier.modifie'
  | 'point-routier.desactive'
  | 'zone-dangereuse.validee'
  | 'zone-dangereuse.desactivee'
  | 'categorie.creee'
  | 'categorie.modifiee';

// Événements reçus par la cartographie
export type TypeEvenementRecu = 'evenement.danger-durable' | 'point-routier.confirme' | 'zone.proposee';

export type ServiceLightWay = 'cartographie' | 'communautaire' | 'prevention' | 'alerte' | 'utilisateurs';

// Canal écouté et service émetteur attendu pour chaque événement reçu.
// Canaux proposés par la cartographie, à confirmer avec les services communautaire et prévention.
export const ORIGINE_EVENEMENT_RECU: Record<TypeEvenementRecu, { canal: string; source: ServiceLightWay }> = {
  'evenement.danger-durable': { canal: 'communautaire.evenements', source: 'communautaire' },
  'point-routier.confirme': { canal: 'communautaire.evenements', source: 'communautaire' },
  'zone.proposee': { canal: 'prevention.zones', source: 'prevention' },
};

// Canaux Redis auxquels la cartographie s'abonne (sans doublon)
export const CANAUX_ECOUTES: string[] = [...new Set(Object.values(ORIGINE_EVENEMENT_RECU).map((o) => o.canal))];

// Canal Redis de chaque événement publié
export const CANAL_PAR_EVENEMENT: Record<TypeEvenementPublie, string> = {
  'point-routier.cree': 'cartographie.points',
  'point-routier.modifie': 'cartographie.points',
  'point-routier.desactive': 'cartographie.points',
  'zone-dangereuse.validee': 'cartographie.zones',
  'zone-dangereuse.desactivee': 'cartographie.zones',
  'categorie.creee': 'cartographie.categories',
  'categorie.modifiee': 'cartographie.categories',
};

// Enveloppe commune à tous les événements
export interface EvenementLightWay<T> {
  // Identifiant unique : le destinataire ignore un événement déjà traité (idempotence)
  id: string;
  type: string;
  source: ServiceLightWay;
  // Date de l'événement, ISO 8601 UTC
  date: string;
  version: number;
  donnees: T;
}

// « Point alertable » : format commun des points permanents (cartographie) et des
// événements communautaires, fusionnés par le service d'alerte dans un seul index.
// Les valeurs de sens, niveauDanger, source et statut sont celles des points routiers (Dev 1).
export interface PointAlertable {
  id: string;
  position: { lat: number; lng: number };
  // Direction concernée (0 à 359°), null si le point vaut dans les deux sens
  cap: number | null;
  sens: string;
  codeCategorie: string;
  niveauDanger: string;
  source: string;
  statut: string;
}

// Construit l'enveloppe d'un événement publié par la cartographie
export function creerEvenement<T>(type: TypeEvenementPublie, donnees: T, date = new Date()): EvenementLightWay<T> {
  return {
    id: randomUUID(),
    type,
    source: 'cartographie',
    date: date.toISOString(),
    version: VERSION_FORMAT_EVENEMENT,
    donnees,
  };
}
