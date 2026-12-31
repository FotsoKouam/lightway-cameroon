import { TypeLieu } from '@prisma/client';
import {
  calculerDifferentiel,
  cleElement,
  compresser,
  construirePaquet,
  decompresser,
  empreinteDonnees,
  sha256,
} from './construction-paquet';
import { DonneesPaquet, LieuHorsLigne } from './horsligne.types';

const ZONE = { id: 2, code: 'centre', nom: 'Centre', bbox: { ouest: 10.4, sud: 3, est: 13.2, nord: 6.3 } };
const lieu = (id: number, nom = `Lieu ${id}`): LieuHorsLigne => ({
  id,
  nom,
  type: TypeLieu.HOPITAL,
  position: { lat: 3.8, lng: 11.5 },
  adresse: null,
  importance: 0,
});
const point = (id: string, niveauDanger = 'ELEVE') => ({
  id,
  position: { lat: 3.8, lng: 11.5 },
  cap: null,
  sens: 'DEUX_SENS',
  codeCategorie: 'PEAGE',
  niveauDanger,
  source: 'ADMINISTRATEUR',
  statut: 'ACTIF',
});
const donnees = (d: Partial<DonneesPaquet> = {}): DonneesPaquet => ({
  lieux: [],
  pointsRoutiers: [],
  zonesDangereuses: [],
  ...d,
});

describe('construction des paquets', () => {
  it('compresse de façon déterministe, et se relit', () => {
    const document = { a: 1, texte: 'Yaoundé' };
    expect(compresser(document).equals(compresser(document))).toBe(true);
    expect(decompresser(compresser(document))).toEqual(document);
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('identifie un élément par son id, ou à défaut par son contenu', () => {
    expect(cleElement({ id: 4 })).toBe('4');
    expect(cleElement({ id: 'z' })).toBe('z');
    expect(cleElement({ nom: 'sans id' })).toBe('{"nom":"sans id"}');
    expect(cleElement(null)).toBe('null');
  });

  it('donne la même empreinte quel que soit l’ordre reçu de la base', () => {
    const a = donnees({ lieux: [lieu(2), lieu(1)], zonesDangereuses: [{ id: 'b' }, { id: 'a' }] });
    const b = donnees({ lieux: [lieu(1), lieu(2)], zonesDangereuses: [{ id: 'a' }, { id: 'b' }] });
    expect(empreinteDonnees(a)).toBe(empreinteDonnees(b));
    expect(empreinteDonnees(a)).not.toBe(empreinteDonnees(donnees({ lieux: [lieu(1)] })));
  });

  it('construit le paquet complet, données triées', () => {
    const paquet = construirePaquet(
      ZONE,
      3,
      donnees({ lieux: [lieu(2), lieu(1)], pointsRoutiers: [point('9'), point('10')] }),
      new Date('2026-12-31T08:00:00Z'),
    );
    expect(paquet).toMatchObject({
      format: 1,
      type: 'complet',
      zone: ZONE,
      version: 3,
      dateGeneration: '2026-12-31T08:00:00.000Z',
    });
    expect(paquet.lieux.map((l) => l.id)).toEqual([1, 2]);
    // Tri par clé texte : '10' avant '9'
    expect(paquet.pointsRoutiers.map((p) => p.id)).toEqual(['10', '9']);
  });

  it('calcule le différentiel : ajouts, modifications et suppressions', () => {
    const date = new Date('2026-12-31T08:00:00Z');
    const avant = construirePaquet(
      ZONE,
      1,
      donnees({ lieux: [lieu(1), lieu(2), lieu(3)], pointsRoutiers: [point('a')], zonesDangereuses: [{ id: 'z1' }] }),
      date,
    );
    const apres = construirePaquet(
      ZONE,
      2,
      donnees({
        lieux: [lieu(1), lieu(2, 'Renommé'), lieu(4)],
        pointsRoutiers: [point('a', 'FAIBLE')],
        zonesDangereuses: [{ id: 'z1' }],
      }),
      date,
    );

    const differentiel = calculerDifferentiel(avant, apres);

    expect(differentiel).toMatchObject({ format: 1, type: 'differentiel', depuisVersion: 1, version: 2, zone: ZONE });
    expect(differentiel.lieux).toEqual({ ajoutes: [lieu(2, 'Renommé'), lieu(4)], supprimes: ['3'] });
    expect(differentiel.pointsRoutiers).toEqual({ ajoutes: [point('a', 'FAIBLE')], supprimes: [] });
    expect(differentiel.zonesDangereuses).toEqual({ ajoutes: [], supprimes: [] });
  });
});
