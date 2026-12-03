import { NatureCompte, StatutCompte, TypeAction } from '@prisma/client';
import { verifierMotDePasse } from '../common/mot-de-passe';
import { INCLURE_COMPTE } from '../common/types/compte.types';
import { creerCompte, creerMoi, creerPrismaFactice, erreurDe, hacheDeTest, MOT_DE_PASSE } from '../testing/fabriques-spec';
import { AccountsService } from './accounts.service';

describe('AccountsService', () => {
  let service: AccountsService;
  let prisma: any;
  let sessions: { revoquerToutesLesSessions: jest.Mock };
  let journal: { journaliser: jest.Mock };

  beforeEach(() => {
    prisma = creerPrismaFactice();
    sessions = { revoquerToutesLesSessions: jest.fn() };
    journal = { journaliser: jest.fn() };
    service = new AccountsService(prisma, sessions as any, journal as any);
  });

  describe('obtenirMonCompte', () => {
    it('renvoie le compte au format du contrat, sans le mot de passe', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());

      const compte = await service.obtenirMonCompte(5);

      expect(prisma.compte.findUnique).toHaveBeenCalledWith({ where: { id: 5 }, include: INCLURE_COMPTE });
      expect(compte).toMatchObject({ idCompte: 5, identifiant: 'jean', nature: NatureCompte.CONDUCTEUR, droits: [] });
      expect(JSON.stringify(compte)).not.toContain('motDePasse');
      expect(compte).not.toHaveProperty('id');
    });

    it('renvoie 401 si le compte n’existe plus ou est supprimé', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ statut: StatutCompte.SUPPRIME }));
      const erreur = await erreurDe(service.obtenirMonCompte(5));
      expect(erreur.getStatus()).toBe(401);
      expect(erreur.getResponse()).toMatchObject({ code: 'UNAUTHENTICATED' });
    });
  });

  describe('modifierMonProfil', () => {
    it('modifie le nom, le contact et la langue', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.compte.update.mockResolvedValue(creerCompte({ nom: 'Jean P.', langue: 'EN' }));

      const compte = await service.modifierMonProfil(5, { nom: 'Jean P.', langue: 'EN' as any });

      expect(prisma.compte.update).toHaveBeenCalledWith({
        where: { id: 5 },
        data: { nom: 'Jean P.', langue: 'EN' },
        include: INCLURE_COMPTE,
      });
      expect(compte.nom).toBe('Jean P.');
      expect(journal.journaliser).not.toHaveBeenCalled();
    });

    it('modifie les champs d’une institution dans la table Institution', async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({ nature: NatureCompte.INSTITUTION, institution: { nomInstitution: 'A', typeInstitution: 'B' } }),
      );
      prisma.compte.update.mockResolvedValue(
        creerCompte({ nature: NatureCompte.INSTITUTION, institution: { nomInstitution: 'Direction', typeInstitution: 'B' } }),
      );

      const compte = await service.modifierMonProfil(5, { nomInstitution: 'Direction' });

      expect(prisma.compte.update.mock.calls[0][0].data).toEqual({ institution: { update: { nomInstitution: 'Direction' } } });
      expect(compte.nomInstitution).toBe('Direction');
    });

    it('modifie les champs d’une entreprise dans la table Entreprise', async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({ nature: NatureCompte.ENTREPRISE, entreprise: { raisonSociale: 'A', secteurActivite: 'B' } }),
      );
      prisma.compte.update.mockResolvedValue(creerCompte({ nature: NatureCompte.ENTREPRISE, entreprise: { raisonSociale: 'X', secteurActivite: 'Y' } }));

      await service.modifierMonProfil(5, { raisonSociale: 'X', secteurActivite: 'Y' });

      expect(prisma.compte.update.mock.calls[0][0].data).toEqual({
        entreprise: { update: { raisonSociale: 'X', secteurActivite: 'Y' } },
      });
    });

    it('refuse un champ d’institution sur un conducteur (400, avec le détail du champ)', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());

      const erreur = await erreurDe(service.modifierMonProfil(5, { nomInstitution: 'X' }));

      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({
        code: 'VALIDATION_ERROR',
        details: [{ champ: 'nomInstitution' }],
      });
      expect(prisma.compte.update).not.toHaveBeenCalled();
    });

    it('refuse un champ d’entreprise sur une institution', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ nature: NatureCompte.INSTITUTION }));
      const erreur = await erreurDe(service.modifierMonProfil(5, { raisonSociale: 'X' }));
      expect(erreur.getStatus()).toBe(400);
    });

    it('renvoie le compte sans rien écrire quand le corps est vide', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      const compte = await service.modifierMonProfil(5, {});
      expect(prisma.compte.update).not.toHaveBeenCalled();
      expect(compte.idCompte).toBe(5);
    });

    it('renvoie 404 pour un compte inexistant ou supprimé', async () => {
      prisma.compte.findUnique.mockResolvedValue(null);
      const erreur = await erreurDe(service.mettreAJourProfil(99, { nom: 'Zoé' }));
      expect(erreur.getStatus()).toBe(404);
    });
  });

  describe('changerMotDePasse', () => {
    it('change le mot de passe, révoque toutes les sessions et journalise, dans une transaction', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ motDePasseHache: await hacheDeTest() }));

      await service.changerMotDePasse(creerMoi(), { motDePasseActuel: MOT_DE_PASSE, nouveauMotDePasse: 'NouveauMdp456' });

      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      const donnees = prisma.compte.update.mock.calls[0][0].data;
      expect(await verifierMotDePasse('NouveauMdp456', donnees.motDePasseHache)).toBe(true);
      // Aucune session épargnée : le contrat révoque tous les jetons de rafraîchissement
      expect(sessions.revoquerToutesLesSessions).toHaveBeenCalledWith(5, undefined, prisma);
      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ auteurId: 5, typeAction: TypeAction.MODIFICATION, typeCible: 'COMPTE', idCible: '5' }),
        prisma,
      );
      expect(JSON.stringify(journal.journaliser.mock.calls)).not.toContain('NouveauMdp456');
    });

    it('refuse un mauvais mot de passe actuel avec 400 INVALID_CURRENT_PASSWORD, sans rien modifier', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ motDePasseHache: await hacheDeTest() }));

      const erreur = await erreurDe(
        service.changerMotDePasse(creerMoi(), { motDePasseActuel: 'faux-mot-de-passe', nouveauMotDePasse: 'NouveauMdp456' }),
      );

      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({ code: 'INVALID_CURRENT_PASSWORD' });
      expect(prisma.compte.update).not.toHaveBeenCalled();
      expect(sessions.revoquerToutesLesSessions).not.toHaveBeenCalled();
    });

    it('refuse un nouveau mot de passe identique à l’ancien', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ motDePasseHache: await hacheDeTest() }));

      const erreur = await erreurDe(
        service.changerMotDePasse(creerMoi(), { motDePasseActuel: MOT_DE_PASSE, nouveauMotDePasse: MOT_DE_PASSE }),
      );

      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'nouveauMotDePasse' }] });
    });
  });
});
