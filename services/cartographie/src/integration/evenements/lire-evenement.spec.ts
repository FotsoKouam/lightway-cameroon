import { CANAUX_ECOUTES } from './evenements.types';
import { lireEvenement } from './lire-evenement';

const valide = {
  id: '3f1c2b9e-7a4d-4e2b-9c1a-5d6e7f8a9b0c',
  type: 'evenement.danger-durable',
  source: 'communautaire',
  date: '2026-12-30T19:00:00.000Z',
  version: 1,
  donnees: { position: { lat: 3.86, lng: 11.51 } },
};

const lire = (objet: object, canal = 'communautaire.evenements') => lireEvenement(canal, JSON.stringify(objet));

describe('lireEvenement', () => {
  it('accepte une enveloppe complète publiée sur le bon canal par le bon service', () => {
    expect(lire(valide)).toEqual({ evenement: valide });
    expect(lire({ ...valide, type: 'zone.proposee', source: 'prevention' }, 'prevention.zones')).toHaveProperty(
      'evenement.type',
      'zone.proposee',
    );
  });

  it('écoute chaque canal une seule fois', () => {
    expect(CANAUX_ECOUTES).toEqual(['communautaire.evenements', 'prevention.zones']);
  });

  it.each([
    ['un texte qui n’est pas du JSON', 'pas du json', 'JSON invalide'],
    ['un tableau', '[]', 'objet attendu'],
    ['null', 'null', 'objet attendu'],
  ])('refuse %s', (_cas, message, raison) => {
    expect(lireEvenement('communautaire.evenements', message)).toEqual({ refus: expect.stringContaining(raison) });
  });

  it.each([
    ['sans id', { ...valide, id: undefined }, 'id'],
    ['avec un id vide', { ...valide, id: '' }, 'id'],
    ['avec un id trop long', { ...valide, id: 'x'.repeat(101) }, 'id'],
    ['d’un type non traité', { ...valide, type: 'point-routier.cree' }, 'type non traité'],
    ['d’un type hérité d’Object', { ...valide, type: 'toString' }, 'type non traité'],
    ['venant d’un autre service', { ...valide, source: 'alerte' }, 'source'],
    ['à la date invalide', { ...valide, date: 'hier' }, 'date'],
    ['d’une autre version', { ...valide, version: 2 }, 'version'],
    ['sans donnees', { ...valide, donnees: undefined }, 'donnees'],
    ['aux donnees non objet', { ...valide, donnees: [1] }, 'donnees'],
  ])('refuse un événement %s', (_cas, evenement, raison) => {
    expect(lire(evenement)).toEqual({ refus: expect.stringContaining(raison) });
  });

  it('refuse un type reçu sur un autre canal que le sien', () => {
    expect(lire(valide, 'prevention.zones')).toEqual({ refus: expect.stringContaining('inattendu sur le canal') });
  });

  it('ne garde que les champs de l’enveloppe', () => {
    expect(lire({ ...valide, intrus: true })).toEqual({ evenement: valide });
  });
});
