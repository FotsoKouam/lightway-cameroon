import { HttpStatus } from '@nestjs/common';
import { StatutTrajet } from '@prisma/client';
import { statutIncompatible, statutRequisPour, transitionPermise } from './statut-trajet';

const { PREPARE, EN_COURS, TERMINE, ABANDONNE } = StatutTrajet;

describe('statut d’un trajet', () => {
  it.each([
    [PREPARE, EN_COURS],
    [EN_COURS, TERMINE],
    [EN_COURS, ABANDONNE],
  ])('permet %s → %s', (de, vers) => {
    expect(transitionPermise(de, vers)).toBe(true);
  });

  it('refuse toute autre transition (16 combinaisons, 3 permises)', () => {
    const tous = Object.values(StatutTrajet);
    const permises = tous.flatMap((de) => tous.filter((vers) => transitionPermise(de, vers)).map((vers) => `${de}→${vers}`));

    expect(permises).toEqual(['PREPARE→EN_COURS', 'EN_COURS→TERMINE', 'EN_COURS→ABANDONNE']);
  });

  it('donne le statut requis pour chaque cible', () => {
    expect(statutRequisPour(EN_COURS)).toBe(PREPARE);
    expect(statutRequisPour(TERMINE)).toBe(EN_COURS);
    expect(statutRequisPour(ABANDONNE)).toBe(EN_COURS);
    expect(statutRequisPour(PREPARE)).toBeNull();
  });

  it('formule un 409 CONFLICT lisible', () => {
    const erreur = statutIncompatible(TERMINE, EN_COURS);

    expect(erreur.getStatus()).toBe(HttpStatus.CONFLICT);
    expect(erreur.getResponse()).toEqual({
      code: 'CONFLICT',
      message: 'Opération impossible : le trajet est terminé (il doit être en cours).',
    });
  });
});
