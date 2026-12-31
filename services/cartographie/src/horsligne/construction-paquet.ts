import { createHash } from 'crypto';
import { gunzipSync, gzipSync } from 'zlib';
import {
  ChangementsCollection,
  DonneesPaquet,
  FORMAT_PAQUET,
  PaquetComplet,
  PaquetDifferentiel,
  ZoneHorsLigneInfo,
} from './horsligne.types';

export const sha256 = (donnees: string | Buffer) => createHash('sha256').update(donnees).digest('hex');

// Compression gzip : même entrée, mêmes octets (Node écrit une date nulle dans l'en-tête),
// donc même empreinte et même ETag.
export const compresser = (document: unknown): Buffer => gzipSync(JSON.stringify(document), { level: 9 });

export const decompresser = <T>(octets: Buffer): T => JSON.parse(gunzipSync(octets).toString('utf8')) as T;

const parId = <T>(elements: T[]): T[] =>
  [...elements].sort((a, b) => {
    const [x, y] = [cleElement(a), cleElement(b)];
    return x < y ? -1 : x > y ? 1 : 0;
  });

// Identifiant d'un élément pour le différentiel : son champ id, à défaut son contenu entier
// (les zones dangereuses du Dev 1 n'ont pas encore de format fixé)
export function cleElement(element: unknown): string {
  const id = (element as { id?: unknown } | null)?.id;
  return typeof id === 'string' || typeof id === 'number' ? String(id) : JSON.stringify(element);
}

// Données triées par id : l'ordre ne dépend pas de la base, l'empreinte non plus
export function normaliserDonnees(donnees: DonneesPaquet): DonneesPaquet {
  return {
    lieux: parId(donnees.lieux),
    pointsRoutiers: parId(donnees.pointsRoutiers),
    zonesDangereuses: parId(donnees.zonesDangereuses),
  };
}

// Empreinte des données seules : deux générations sans changement donnent la même
export const empreinteDonnees = (donnees: DonneesPaquet) => sha256(JSON.stringify(normaliserDonnees(donnees)));

export function construirePaquet(
  zone: ZoneHorsLigneInfo,
  version: number,
  donnees: DonneesPaquet,
  date: Date,
): PaquetComplet {
  return {
    format: FORMAT_PAQUET,
    type: 'complet',
    zone,
    version,
    dateGeneration: date.toISOString(),
    ...normaliserDonnees(donnees),
  };
}

function changements<T>(avant: T[], apres: T[]): ChangementsCollection<T> {
  const anciens = new Map(avant.map((element) => [cleElement(element), JSON.stringify(element)]));
  const cles = new Set<string>();
  const ajoutes: T[] = [];
  for (const element of apres) {
    const cle = cleElement(element);
    cles.add(cle);
    if (anciens.get(cle) !== JSON.stringify(element)) ajoutes.push(element);
  }
  const supprimes = [...anciens.keys()].filter((cle) => !cles.has(cle));
  return { ajoutes, supprimes };
}

// Ce que le mobile doit appliquer à la version « avant » pour obtenir « apres » :
// remplacer ou ajouter chaque élément de « ajoutes », retirer chaque id de « supprimes ».
export function calculerDifferentiel(avant: PaquetComplet, apres: PaquetComplet): PaquetDifferentiel {
  return {
    format: FORMAT_PAQUET,
    type: 'differentiel',
    zone: apres.zone,
    depuisVersion: avant.version,
    version: apres.version,
    dateGeneration: apres.dateGeneration,
    lieux: changements(avant.lieux, apres.lieux),
    pointsRoutiers: changements(avant.pointsRoutiers, apres.pointsRoutiers),
    zonesDangereuses: changements(avant.zonesDangereuses, apres.zonesDangereuses),
  };
}
