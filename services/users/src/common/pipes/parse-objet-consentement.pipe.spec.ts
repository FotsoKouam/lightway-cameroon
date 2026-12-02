import { ObjetConsentement } from '@prisma/client';
import { erreurDe } from '../../testing/fabriques-spec';
import { ParseObjetConsentementPipe } from './parse-objet-consentement.pipe';

describe('ParseObjetConsentementPipe', () => {
  const pipe = new ParseObjetConsentementPipe();

  it.each(Object.values(ObjetConsentement))('accepte %s', (objet) => {
    expect(pipe.transform(objet)).toBe(objet);
  });

  it('refuse un objet inconnu avec 400 VALIDATION_ERROR', async () => {
    const erreur = await erreurDe(Promise.resolve().then(() => pipe.transform('AUTRE')));
    expect(erreur.getStatus()).toBe(400);
    expect(erreur.getResponse()).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'objet' }] });
  });
});
