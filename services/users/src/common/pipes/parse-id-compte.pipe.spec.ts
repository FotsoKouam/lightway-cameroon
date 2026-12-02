import { erreurDe } from '../../testing/fabriques-spec';
import { ParseIdComptePipe } from './parse-id-compte.pipe';

describe('ParseIdComptePipe', () => {
  const pipe = new ParseIdComptePipe();

  it('convertit un entier positif', () => {
    expect(pipe.transform('42')).toBe(42);
  });

  it.each(['0', '-3', 'abc', '1.5', '007', '', '12abc'])('refuse « %s » avec 400 VALIDATION_ERROR', async (valeur) => {
    const erreur = await erreurDe(Promise.resolve().then(() => pipe.transform(valeur)));
    expect(erreur.getStatus()).toBe(400);
    expect(erreur.getResponse()).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'idCompte' }] });
  });

  it('renvoie 404 pour un identifiant plus grand que la base ne peut stocker', async () => {
    const erreur = await erreurDe(Promise.resolve().then(() => pipe.transform('99999999999')));
    expect(erreur.getStatus()).toBe(404);
    expect(erreur.getResponse()).toMatchObject({ code: 'NOT_FOUND' });
  });
});
