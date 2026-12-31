import { HttpStatus } from '@nestjs/common';
import { Favori, Prisma, TypeLieu } from '@prisma/client';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { LieuxRepository } from '../lieux/lieux.repository';
import { Lieu } from '../lieux/lieux.types';
import { FavorisRepository } from './favoris.repository';
import { FavorisService } from './favoris.service';

const COMPTE = 7;
const TOTAL_MVAN: Lieu = { id: 1890, nom: 'Total Mvan', type: TypeLieu.STATION_SERVICE, position: { lat: 3.8284, lng: 11.5179 }, adresse: 'Yaoundé' };
const HOPITAL: Lieu = { id: 1758, nom: 'Hôpital Central', type: TypeLieu.HOPITAL, position: { lat: 3.8715, lng: 11.5104 }, adresse: 'Yaoundé' };

function favori(id: number, nom: string, lieuId: number): Favori {
  return { id, compteId: COMPTE, nom, lieuId, dateCreation: new Date('2026-12-30T21:00:00.000Z') };
}

// Vérifie le statut et le code d'une ErreurApi
async function attendreErreur(promesse: Promise<unknown>, statut: number, code: CodeErreur, message?: string) {
  const erreur = await promesse.catch((e: unknown) => e);
  expect(erreur).toBeInstanceOf(ErreurApi);
  expect((erreur as ErreurApi).getStatus()).toBe(statut);
  expect((erreur as ErreurApi).getResponse()).toMatchObject({ code, ...(message ? { message } : {}) });
}

describe('FavorisService', () => {
  let depot: Record<keyof FavorisRepository, jest.Mock>;
  let lieux: { trouverParId: jest.Mock; trouverParIds: jest.Mock };
  let service: FavorisService;

  beforeEach(() => {
    depot = { lister: jest.fn(), trouverConflit: jest.fn(), creer: jest.fn(), supprimer: jest.fn() };
    lieux = { trouverParId: jest.fn(), trouverParIds: jest.fn() };
    service = new FavorisService(depot as unknown as FavorisRepository, lieux as unknown as LieuxRepository);
  });

  describe('lister', () => {
    it('joint à chaque favori son lieu, en une seule lecture des lieux', async () => {
      depot.lister.mockResolvedValue([favori(2, 'Bureau', 1758), favori(1, 'Maison', 1890)]);
      lieux.trouverParIds.mockResolvedValue([TOTAL_MVAN, HOPITAL]);

      const favoris = await service.lister(COMPTE);

      expect(depot.lister).toHaveBeenCalledWith(COMPTE);
      expect(lieux.trouverParIds).toHaveBeenCalledWith([1758, 1890]);
      expect(favoris).toEqual([
        { id: 2, nom: 'Bureau', lieu: HOPITAL, dateCreation: new Date('2026-12-30T21:00:00.000Z') },
        { id: 1, nom: 'Maison', lieu: TOTAL_MVAN, dateCreation: new Date('2026-12-30T21:00:00.000Z') },
      ]);
    });

    it('renvoie une liste vide sans favori', async () => {
      depot.lister.mockResolvedValue([]);
      lieux.trouverParIds.mockResolvedValue([]);

      await expect(service.lister(COMPTE)).resolves.toEqual([]);
    });
  });

  describe('creer', () => {
    it('crée le favori pour le compte du jeton et renvoie son lieu', async () => {
      lieux.trouverParId.mockResolvedValue(TOTAL_MVAN);
      depot.trouverConflit.mockResolvedValue(null);
      depot.creer.mockResolvedValue(favori(1, 'Maison', 1890));

      const resultat = await service.creer(COMPTE, { nom: 'Maison', idLieu: 1890 });

      expect(depot.creer).toHaveBeenCalledWith(COMPTE, 'Maison', 1890);
      expect(resultat).toMatchObject({ id: 1, nom: 'Maison', lieu: TOTAL_MVAN });
    });

    it('refuse un lieu inexistant (404)', async () => {
      lieux.trouverParId.mockResolvedValue(null);

      await attendreErreur(service.creer(COMPTE, { nom: 'Maison', idLieu: 1 }), HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND);
      expect(depot.creer).not.toHaveBeenCalled();
    });

    it('refuse un lieu déjà en favori (409)', async () => {
      lieux.trouverParId.mockResolvedValue(TOTAL_MVAN);
      depot.trouverConflit.mockResolvedValue(favori(1, 'Maison', 1890));

      await attendreErreur(
        service.creer(COMPTE, { nom: 'Station', idLieu: 1890 }),
        HttpStatus.CONFLICT,
        CodeErreur.CONFLICT,
        'Ce lieu est déjà dans vos favoris.',
      );
    });

    it('refuse un nom déjà utilisé (409)', async () => {
      lieux.trouverParId.mockResolvedValue(HOPITAL);
      depot.trouverConflit.mockResolvedValue(favori(1, 'Maison', 1890));

      await attendreErreur(
        service.creer(COMPTE, { nom: 'MAISON', idLieu: 1758 }),
        HttpStatus.CONFLICT,
        CodeErreur.CONFLICT,
        'Vous avez déjà un favori portant ce nom.',
      );
    });

    it.each([
      [['compteId', 'lieuId'], 'Ce lieu est déjà dans vos favoris.'],
      [['compteId', 'nom'], 'Vous avez déjà un favori portant ce nom.'],
    ])('transforme la contrainte unique de la base (%j) en 409, pour deux requêtes simultanées', async (champs, message) => {
      lieux.trouverParId.mockResolvedValue(TOTAL_MVAN);
      depot.trouverConflit.mockResolvedValue(null);
      depot.creer.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: '5.22.0', meta: { target: champs } }),
      );

      await attendreErreur(service.creer(COMPTE, { nom: 'Maison', idLieu: 1890 }), HttpStatus.CONFLICT, CodeErreur.CONFLICT, message);
    });

    it('laisse remonter les autres erreurs de la base', async () => {
      lieux.trouverParId.mockResolvedValue(TOTAL_MVAN);
      depot.trouverConflit.mockResolvedValue(null);
      depot.creer.mockRejectedValue(new Error('connexion perdue'));

      await expect(service.creer(COMPTE, { nom: 'Maison', idLieu: 1890 })).rejects.toThrow('connexion perdue');
    });
  });

  describe('supprimer', () => {
    it('supprime un favori du compte', async () => {
      depot.supprimer.mockResolvedValue(1);

      await expect(service.supprimer(COMPTE, 1)).resolves.toBeUndefined();
      expect(depot.supprimer).toHaveBeenCalledWith(COMPTE, 1);
    });

    it('répond 404 pour un favori inexistant ou d’un autre compte', async () => {
      depot.supprimer.mockResolvedValue(0);

      await attendreErreur(service.supprimer(COMPTE, 1), HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND);
    });
  });
});
