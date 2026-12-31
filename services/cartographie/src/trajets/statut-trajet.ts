import { HttpStatus } from '@nestjs/common';
import { StatutTrajet } from '@prisma/client';
import { CodeErreur, ErreurApi } from '../common/erreurs';

// Transitions permises (décision d'équipe, docs/api-carto.md) :
//   PREPARE → EN_COURS (démarrer), puis EN_COURS → TERMINE ou ABANDONNE.
// TERMINE et ABANDONNE sont définitifs.
const TRANSITIONS: Record<StatutTrajet, readonly StatutTrajet[]> = {
  PREPARE: [StatutTrajet.EN_COURS],
  EN_COURS: [StatutTrajet.TERMINE, StatutTrajet.ABANDONNE],
  TERMINE: [],
  ABANDONNE: [],
};

export function transitionPermise(de: StatutTrajet, vers: StatutTrajet): boolean {
  return TRANSITIONS[de].includes(vers);
}

// Statut d'origine requis pour atteindre « vers » (une seule origine par cible)
export function statutRequisPour(vers: StatutTrajet): StatutTrajet | null {
  const origine = (Object.keys(TRANSITIONS) as StatutTrajet[]).find((de) => TRANSITIONS[de].includes(vers));
  return origine ?? null;
}

const LIBELLES: Record<StatutTrajet, string> = {
  PREPARE: 'préparé',
  EN_COURS: 'en cours',
  TERMINE: 'terminé',
  ABANDONNE: 'abandonné',
};

// 409 CONFLICT : l'opération demande un autre statut que celui du trajet
export function statutIncompatible(actuel: StatutTrajet, attendu: StatutTrajet): ErreurApi {
  return new ErreurApi(
    HttpStatus.CONFLICT,
    CodeErreur.CONFLICT,
    `Opération impossible : le trajet est ${LIBELLES[actuel]} (il doit être ${LIBELLES[attendu]}).`,
  );
}
