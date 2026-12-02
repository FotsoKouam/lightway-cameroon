import { NatureCompte, Prisma, StatutCompte, TypeAction } from '@prisma/client';
import { AccountsService } from '../accounts/accounts.service';
import { verifierMotDePasse } from '../common/mot-de-passe';
import { INCLURE_COMPTE } from '../common/types/compte.types';
import { creerCompte, creerMoi, creerPrismaFactice, erreurDe } from '../testing/fabriques-spec';
import { AdminAccountsService } from './admin-accounts.service';
import { AdminAccountCreateDto } from './dto/admin-account-create.dto';

const ADMIN = creerMoi({ id: 1, nature: NatureCompte.ADMINISTRATEUR });

function creation(surcharge: Partial<AdminAccountCreateDto> = {}): AdminAccountCreateDto {
  return {
    nature: NatureCompte.CONDUCTEUR,
    nom: 'Jean Mballa',
    identifiant: 'jean.mballa',
    contact: '+237670000000',
    motDePasse: 'MotDePasse123',
    langue: 'FR' as any,
    ...surcharge,
  };
}

const droit = (id: number, code: string) => ({ id, code, libelle: code });

describe('AdminAccountsService', () => {
  let service: AdminAccountsService;
  let prisma: any;
  let sessions: { revoquerToutesLesSessions: jest.Mock };
  let journal: { journaliser: jest.Mock };

  beforeEach(() => {
    prisma = creerPrismaFactice();
    sessions = { revoquerToutesLesSessions: jest.fn() };
    journal = { journaliser: jest.fn() };
    // Le vrai AccountsService sert pour la modification du profil : on vérifie l'enchaînement avec lui
    const accounts = new AccountsService(prisma, sessions as any, journal as any);
    service = new AdminAccountsService(prisma, accounts, sessions as any, journal as any);
    prisma.compte.create.mockImplementation(({ data }) =>
      Promise.resolve(creerCompte({ id: 42, ...data, droits: [], institution: null, entreprise: null })),
    );
  });

  describe('lister', () => {
    it('applique la pagination par défaut, exclut les comptes supprimés et renvoie {items, page, pageSize, total}', async () => {
      prisma.compte.count.mockResolvedValue(1);
      prisma.compte.findMany.mockResolvedValue([creerCompte()]);

      const page = await service.lister({});

      expect(prisma.compte.findMany).toHaveBeenCalledWith({
        where: { statut: { not: StatutCompte.SUPPRIME } },
        include: INCLURE_COMPTE,
        orderBy: [{ dateCreation: 'desc' }, { id: 'desc' }],
        skip: 0,
        take: 20,
      });
      expect(page).toMatchObject({ page: 1, pageSize: 20, total: 1 });
      expect(page.items[0]).toMatchObject({ idCompte: 5 });
    });

    it('filtre par nature, statut et texte (identifiant ou nom, sans tenir compte de la casse)', async () => {
      await service.lister({ nature: NatureCompte.ENTREPRISE, statut: StatutCompte.EN_ATTENTE_DROITS, q: ' Trans ', page: 3, pageSize: 10 });

      const requete = prisma.compte.findMany.mock.calls[0][0];
      expect(requete.where).toEqual({
        statut: 'EN_ATTENTE_DROITS',
        nature: 'ENTREPRISE',
        OR: [
          { identifiant: { contains: 'Trans', mode: 'insensitive' } },
          { nom: { contains: 'Trans', mode: 'insensitive' } },
        ],
      });
      expect(requete.skip).toBe(20);
      expect(requete.take).toBe(10);
      expect(prisma.compte.count).toHaveBeenCalledWith({ where: requete.where });
    });

    it('ignore un texte de recherche vide', async () => {
      await service.lister({ q: '   ' });
      expect(prisma.compte.findMany.mock.calls[0][0].where).toEqual({ statut: { not: 'SUPPRIME' } });
    });
  });

  describe('obtenir', () => {
    it('renvoie le compte', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ id: 9 }));
      expect(await service.obtenir(9)).toMatchObject({ idCompte: 9 });
    });

    it.each([[null], [creerCompte({ statut: StatutCompte.SUPPRIME })]])('renvoie 404 NOT_FOUND pour %# (inexistant ou supprimé)', async (compte) => {
      prisma.compte.findUnique.mockResolvedValue(compte);
      const erreur = await erreurDe(service.obtenir(9));
      expect(erreur.getStatus()).toBe(404);
      expect(erreur.getResponse()).toMatchObject({ code: 'NOT_FOUND' });
    });
  });

  describe('creer', () => {
    it('crée un conducteur ACTIF, sans consentement, et journalise CREATION dans la même transaction', async () => {
      const compte = await service.creer(creation(), ADMIN);

      const donnees = prisma.compte.create.mock.calls[0][0].data;
      expect(donnees).toMatchObject({ identifiant: 'jean.mballa', nature: 'CONDUCTEUR', statut: 'ACTIF' });
      expect(donnees.consentements).toBeUndefined();
      expect(await verifierMotDePasse('MotDePasse123', donnees.motDePasseHache)).toBe(true);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(journal.journaliser).toHaveBeenCalledWith(
        { auteurId: 1, typeAction: TypeAction.CREATION, typeCible: 'COMPTE', idCible: '42', detail: "Création d'un compte CONDUCTEUR" },
        prisma,
      );
      expect(compte).toMatchObject({ idCompte: 42, nature: 'CONDUCTEUR' });
      expect(JSON.stringify(compte)).not.toContain('motDePasse');
    });

    it('crée un administrateur ACTIF', async () => {
      await service.creer(creation({ nature: NatureCompte.ADMINISTRATEUR }), ADMIN);
      expect(prisma.compte.create.mock.calls[0][0].data).toMatchObject({ nature: 'ADMINISTRATEUR', statut: 'ACTIF' });
    });

    it('crée une institution EN_ATTENTE_DROITS quand aucun droit n’est fourni', async () => {
      await service.creer(creation({ nature: NatureCompte.INSTITUTION, nomInstitution: 'Direction', typeInstitution: 'Ministère' }), ADMIN);

      const donnees = prisma.compte.create.mock.calls[0][0].data;
      expect(donnees.statut).toBe('EN_ATTENTE_DROITS');
      expect(donnees.institution).toEqual({ create: { nomInstitution: 'Direction', typeInstitution: 'Ministère' } });
      expect(donnees.droits).toEqual({ create: [] });
    });

    it('crée une entreprise ACTIVE avec ses droits quand codesDroits est fourni, en traçant l’administrateur', async () => {
      prisma.droitAcces.findMany.mockResolvedValue([droit(2, 'CONSULTER_SCORES_CONDUCTEURS')]);

      await service.creer(
        creation({
          nature: NatureCompte.ENTREPRISE,
          raisonSociale: 'Transports Express SARL',
          secteurActivite: 'Transport',
          codesDroits: ['CONSULTER_SCORES_CONDUCTEURS'],
        }),
        ADMIN,
      );

      const donnees = prisma.compte.create.mock.calls[0][0].data;
      expect(donnees.statut).toBe('ACTIF');
      expect(donnees.entreprise).toEqual({ create: { raisonSociale: 'Transports Express SARL', secteurActivite: 'Transport' } });
      expect(donnees.droits).toEqual({ create: [{ droitId: 2, attribueParId: 1 }] });
      expect(journal.journaliser.mock.calls[0][0].detail).toContain('CONSULTER_SCORES_CONDUCTEURS');
    });

    it('renvoie 409 CONFLICT quand l’identifiant existe déjà', async () => {
      prisma.compte.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '5' }));
      const erreur = await erreurDe(service.creer(creation(), ADMIN));
      expect(erreur.getStatus()).toBe(409);
      expect(erreur.getResponse()).toMatchObject({ code: 'CONFLICT' });
      expect(journal.journaliser).not.toHaveBeenCalled();
    });

    it('refuse des droits pour un conducteur', async () => {
      const erreur = await erreurDe(service.creer(creation({ codesDroits: ['CONSULTER_SCORES_CONDUCTEURS'] }), ADMIN));
      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'codesDroits' }] });
      expect(prisma.compte.create).not.toHaveBeenCalled();
    });

    it('refuse un droit réservé à l’autre nature (TRANSMETTRE_DONNEES_OFFICIELLES pour une entreprise)', async () => {
      const erreur = await erreurDe(
        service.creer(
          creation({ nature: NatureCompte.ENTREPRISE, raisonSociale: 'X SARL', secteurActivite: 'Y', codesDroits: ['TRANSMETTRE_DONNEES_OFFICIELLES'] }),
          ADMIN,
        ),
      );
      expect(erreur.getStatus()).toBe(400);
    });

    it('refuse un droit absent de la base (seed pas à jour) avec 400 et ne crée rien', async () => {
      prisma.droitAcces.findMany.mockResolvedValue([]);
      const erreur = await erreurDe(
        service.creer(
          creation({ nature: NatureCompte.INSTITUTION, nomInstitution: 'Direction', typeInstitution: 'Ministère', codesDroits: ['TRANSMETTRE_DONNEES_OFFICIELLES'] }),
          ADMIN,
        ),
      );
      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({ details: [{ champ: 'codesDroits', message: expect.stringContaining('inconnu') }] });
      expect(prisma.compte.create).not.toHaveBeenCalled();
    });

    it('refuse un champ d’institution sur un compte d’une autre nature', async () => {
      const erreur = await erreurDe(service.creer(creation({ nomInstitution: 'X' }), ADMIN));
      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toMatchObject({ details: [{ champ: 'nomInstitution' }] });
    });
  });

  describe('modifier', () => {
    it('modifie le compte et journalise MODIFICATION avec les noms des champs, jamais leurs valeurs', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ id: 9 }));
      prisma.compte.update.mockResolvedValue(creerCompte({ id: 9, nom: 'Nouveau Nom' }));

      const compte = await service.modifier(9, { nom: 'Nouveau Nom', contact: 'secret@example.com' }, ADMIN);

      expect(compte.nom).toBe('Nouveau Nom');
      expect(journal.journaliser).toHaveBeenCalledWith(
        {
          auteurId: 1,
          typeAction: TypeAction.MODIFICATION,
          typeCible: 'COMPTE',
          idCible: '9',
          detail: 'Champs modifiés : nom, contact',
        },
        prisma,
      );
      expect(JSON.stringify(journal.journaliser.mock.calls)).not.toContain('secret@example.com');
    });

    it('renvoie 404 pour un compte inexistant, sans journal', async () => {
      prisma.compte.findUnique.mockResolvedValue(null);
      const erreur = await erreurDe(service.modifier(99, { nom: 'Zoé' }, ADMIN));
      expect(erreur.getStatus()).toBe(404);
      expect(journal.journaliser).not.toHaveBeenCalled();
    });

    it('ne journalise rien quand le corps est vide', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ id: 9 }));
      await service.modifier(9, {}, ADMIN);
      expect(journal.journaliser).not.toHaveBeenCalled();
    });

    it('refuse un champ d’entreprise sur un conducteur', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ id: 9 }));
      const erreur = await erreurDe(service.modifier(9, { raisonSociale: 'X' }, ADMIN));
      expect(erreur.getStatus()).toBe(400);
    });
  });

  describe('reinitialiserMotDePasse', () => {
    it('change le mot de passe, remet les échecs à zéro, révoque les sessions et journalise sans le mot de passe', async () => {
      prisma.compte.findUnique.mockResolvedValue({ id: 9, statut: StatutCompte.ACTIF });

      await service.reinitialiserMotDePasse(9, { nouveauMotDePasse: 'NouveauMdp456' }, ADMIN);

      const donnees = prisma.compte.update.mock.calls[0][0];
      expect(donnees.where).toEqual({ id: 9 });
      expect(donnees.data.nbEchecsConnexion).toBe(0);
      expect(await verifierMotDePasse('NouveauMdp456', donnees.data.motDePasseHache)).toBe(true);
      expect(sessions.revoquerToutesLesSessions).toHaveBeenCalledWith(9, undefined, prisma);
      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ auteurId: 1, typeAction: TypeAction.MODIFICATION, idCible: '9' }),
        prisma,
      );
      expect(JSON.stringify(journal.journaliser.mock.calls)).not.toContain('NouveauMdp456');
    });

    it('renvoie 404 pour un compte inexistant', async () => {
      prisma.compte.findUnique.mockResolvedValue(null);
      const erreur = await erreurDe(service.reinitialiserMotDePasse(9, { nouveauMotDePasse: 'NouveauMdp456' }, ADMIN));
      expect(erreur.getStatus()).toBe(404);
      expect(prisma.compte.update).not.toHaveBeenCalled();
    });
  });
});
