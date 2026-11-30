import { BadRequestException, ConflictException, ForbiddenException, HttpException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Langue, NatureCompte, Prisma, StatutCompte, TypeAction } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { SessionService } from './session.service';

const MOT_DE_PASSE = 'MotDePasse123';
const HASH = bcrypt.hashSync(MOT_DE_PASSE, 4);

// Construit un compte de test avec ses droits
function creerCompte(surcharge: Partial<Record<string, unknown>> = {}) {
  return {
    id: 'compte-1',
    identifiant: 'jean',
    motDePasseHache: HASH,
    nom: 'Jean',
    contact: null,
    nature: NatureCompte.CONDUCTEUR,
    langue: Langue.FR,
    statut: StatutCompte.ACTIF,
    nbEchecsConnexion: 0,
    bloqueJusquA: null,
    motifBlocage: null,
    derniereConnexion: null,
    dateSuppression: null,
    reputation: 0,
    dateCreation: new Date(),
    dateModification: new Date(),
    droits: [],
    ...surcharge,
  } as any;
}

describe('AuthService', () => {
  let service: AuthService;
  let prisma: any;
  let sessions: jest.Mocked<Pick<SessionService, keyof SessionService>>;
  let journal: { journaliser: jest.Mock };

  beforeEach(() => {
    prisma = {
      compte: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      reinitialisationMotDePasse: {
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        create: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      },
      $transaction: jest.fn((arg) => (typeof arg === 'function' ? arg(prisma) : Promise.all(arg))),
    };
    sessions = {
      creerSession: jest.fn().mockResolvedValue({ sessionId: 'session-1', jeton: 'jeton-rafraichissement' }),
      trouverSessionValide: jest.fn(),
      renouvelerJeton: jest.fn(),
      revoquerSession: jest.fn(),
      revoquerToutesLesSessions: jest.fn(),
    } as any;
    journal = { journaliser: jest.fn() };

    const config = { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService;
    const jwt = new JwtService({ secret: 'secret-de-test', signOptions: { expiresIn: '1h' } });
    service = new AuthService(
      prisma as PrismaService,
      jwt,
      config,
      sessions as unknown as SessionService,
      journal as unknown as JournalService,
    );
  });

  describe('inscrire', () => {
    it('crée un conducteur actif avec un mot de passe haché et ouvre une session', async () => {
      prisma.compte.create.mockImplementation(({ data }) => Promise.resolve(creerCompte(data)));

      const reponse = await service.inscrire({
        nature: NatureCompte.CONDUCTEUR,
        identifiant: 'jean',
        motDePasse: MOT_DE_PASSE,
        nom: 'Jean',
      });

      const donnees = prisma.compte.create.mock.calls[0][0].data;
      expect(donnees.statut).toBe(StatutCompte.ACTIF);
      expect(donnees.motDePasseHache).not.toBe(MOT_DE_PASSE);
      expect(await bcrypt.compare(MOT_DE_PASSE, donnees.motDePasseHache)).toBe(true);
      expect(reponse.jetonAcces).toBeDefined();
      expect(reponse.expireDans).toBe(3600);
      expect(reponse.compte).not.toHaveProperty('motDePasseHache');
      expect(journal.journaliser).not.toHaveBeenCalled();
    });

    it("met une institution en attente de droits et le journalise", async () => {
      prisma.compte.create.mockImplementation(({ data }) => Promise.resolve(creerCompte(data)));

      await service.inscrire({
        nature: NatureCompte.INSTITUTION,
        identifiant: 'mintp',
        motDePasse: MOT_DE_PASSE,
        nom: 'MINTP',
        nomInstitution: 'Ministère des Travaux publics',
        typeInstitution: 'Ministère',
      });

      const donnees = prisma.compte.create.mock.calls[0][0].data;
      expect(donnees.statut).toBe(StatutCompte.EN_ATTENTE_DROITS);
      expect(donnees.institution.create.nomInstitution).toBe('Ministère des Travaux publics');
      expect(journal.journaliser).toHaveBeenCalledWith(expect.objectContaining({ typeAction: TypeAction.CREATION }));
    });

    it('refuse un identifiant déjà utilisé', async () => {
      prisma.compte.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '5' }),
      );

      await expect(
        service.inscrire({ nature: NatureCompte.UTILISATEUR, identifiant: 'jean', motDePasse: MOT_DE_PASSE, nom: 'Jean' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('connecter', () => {
    it('connecte avec le bon mot de passe et remet le compteur d’échecs à zéro', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ nbEchecsConnexion: 3 }));
      prisma.compte.update.mockResolvedValue(creerCompte());

      const reponse = await service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE });

      expect(prisma.compte.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ nbEchecsConnexion: 0 }) }),
      );
      expect(sessions.creerSession).toHaveBeenCalled();
      expect(reponse.jetonRafraichissement).toBe('jeton-rafraichissement');
    });

    it('refuse un identifiant inconnu avec le message générique', async () => {
      prisma.compte.findUnique.mockResolvedValue(null);

      await expect(service.connecter({ identifiant: 'inconnu', motDePasse: 'x' })).rejects.toThrow(
        'Identifiant ou mot de passe incorrect',
      );
    });

    it('compte un échec quand le mot de passe est faux', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.compte.update.mockResolvedValue(creerCompte({ nbEchecsConnexion: 1 }));

      await expect(service.connecter({ identifiant: 'jean', motDePasse: 'faux' })).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(prisma.compte.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { nbEchecsConnexion: { increment: 1 } } }),
      );
      expect(sessions.creerSession).not.toHaveBeenCalled();
    });

    it('bloque temporairement le compte au 5e échec et le journalise', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ nbEchecsConnexion: 4 }));
      prisma.compte.update.mockResolvedValue(creerCompte({ nbEchecsConnexion: 5 }));
      prisma.compte.updateMany.mockResolvedValue({ count: 1 });

      const erreur = await service.connecter({ identifiant: 'jean', motDePasse: 'faux' }).catch((e) => e);

      expect(erreur).toBeInstanceOf(HttpException);
      expect(erreur.getStatus()).toBe(423);
      expect(prisma.compte.updateMany.mock.calls[0][0].data.statut).toBe(StatutCompte.BLOQUE_TEMPORAIREMENT);
      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ auteurId: null, typeAction: TypeAction.BLOCAGE }),
      );
    });

    it('refuse un compte encore bloqué temporairement, même avec le bon mot de passe', async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({ statut: StatutCompte.BLOQUE_TEMPORAIREMENT, bloqueJusquA: new Date(Date.now() + 60_000) }),
      );

      const erreur = await service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE }).catch((e) => e);

      expect(erreur.getStatus()).toBe(423);
      expect(sessions.creerSession).not.toHaveBeenCalled();
    });

    it('lève un blocage temporaire expiré puis connecte', async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({ statut: StatutCompte.BLOQUE_TEMPORAIREMENT, bloqueJusquA: new Date(Date.now() - 60_000) }),
      );
      prisma.compte.update.mockResolvedValue(creerCompte());

      await service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE });

      expect(prisma.compte.update.mock.calls[0][0].data).toEqual(
        expect.objectContaining({ statut: StatutCompte.ACTIF, bloqueJusquA: null }),
      );
      expect(sessions.creerSession).toHaveBeenCalled();
    });

    it('remet une organisation sans droits en attente après son blocage temporaire', async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({
          nature: NatureCompte.ENTREPRISE,
          statut: StatutCompte.BLOQUE_TEMPORAIREMENT,
          bloqueJusquA: new Date(Date.now() - 60_000),
        }),
      );
      prisma.compte.update.mockResolvedValue(creerCompte({ nature: NatureCompte.ENTREPRISE }));

      await service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE });

      expect(prisma.compte.update.mock.calls[0][0].data.statut).toBe(StatutCompte.EN_ATTENTE_DROITS);
    });

    it("refuse un compte bloqué par l'administrateur en indiquant le motif", async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({ statut: StatutCompte.BLOQUE, motifBlocage: 'Signalements abusifs' }),
      );

      const erreur = await service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE }).catch((e) => e);

      expect(erreur).toBeInstanceOf(ForbiddenException);
      expect(erreur.message).toContain('Signalements abusifs');
    });

    it('refuse un compte supprimé comme un identifiant inconnu', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ statut: StatutCompte.SUPPRIME }));

      await expect(service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE })).rejects.toThrow(
        'Identifiant ou mot de passe incorrect',
      );
    });

    it("journalise la connexion d'un administrateur", async () => {
      const administrateur = creerCompte({ nature: NatureCompte.ADMINISTRATEUR });
      prisma.compte.findUnique.mockResolvedValue(administrateur);
      prisma.compte.update.mockResolvedValue(administrateur);

      await service.connecter({ identifiant: 'admin', motDePasse: MOT_DE_PASSE });

      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ typeAction: TypeAction.CONNEXION_ADMIN }),
      );
    });
  });

  describe('rafraichir', () => {
    it('renvoie un nouveau jeton et remplace le jeton de rafraîchissement', async () => {
      sessions.trouverSessionValide.mockResolvedValue({ id: 'session-1', compte: creerCompte() } as any);
      sessions.renouvelerJeton.mockResolvedValue('nouveau-jeton');

      const reponse = await service.rafraichir('ancien-jeton');

      expect(reponse.jetonRafraichissement).toBe('nouveau-jeton');
    });

    it('refuse un jeton inconnu, expiré ou révoqué', async () => {
      sessions.trouverSessionValide.mockResolvedValue(null);

      await expect(service.rafraichir('jeton')).rejects.toBeInstanceOf(UnauthorizedException);
    });

    it('ferme la session si le compte a été bloqué entre-temps', async () => {
      sessions.trouverSessionValide.mockResolvedValue({
        id: 'session-1',
        compte: creerCompte({ statut: StatutCompte.BLOQUE }),
      } as any);

      await expect(service.rafraichir('jeton')).rejects.toBeInstanceOf(UnauthorizedException);
      expect(sessions.revoquerSession).toHaveBeenCalledWith('session-1');
    });
  });

  describe('réinitialisation du mot de passe', () => {
    it('crée un code haché pour un compte existant', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());

      const reponse = await service.demanderReinitialisation({ identifiant: 'jean' });

      const code = prisma.reinitialisationMotDePasse.create.mock.calls[0][0].data.codeHache;
      expect(code).toMatch(/^\$2[aby]\$/);
      expect(reponse.message).toContain('Si ce compte existe');
    });

    it('répond la même chose pour un compte inexistant, sans créer de code', async () => {
      prisma.compte.findUnique.mockResolvedValue(null);

      const reponse = await service.demanderReinitialisation({ identifiant: 'inconnu' });

      expect(prisma.reinitialisationMotDePasse.create).not.toHaveBeenCalled();
      expect(reponse.message).toContain('Si ce compte existe');
    });

    it('ne crée plus de code au-delà de 3 demandes par heure', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.reinitialisationMotDePasse.count.mockResolvedValue(3);

      await service.demanderReinitialisation({ identifiant: 'jean' });

      expect(prisma.reinitialisationMotDePasse.create).not.toHaveBeenCalled();
    });

    it('compte une tentative quand le code est faux', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.reinitialisationMotDePasse.findFirst.mockResolvedValue({
        id: 'demande-1',
        codeHache: bcrypt.hashSync('123456', 4),
        nbTentatives: 0,
      });

      await expect(
        service.reinitialiserMotDePasse({ identifiant: 'jean', code: '000000', nouveauMotDePasse: 'Nouveau123' }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.reinitialisationMotDePasse.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { nbTentatives: { increment: 1 } } }),
      );
    });

    it('refuse un code après 5 tentatives, même correct', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.reinitialisationMotDePasse.findFirst.mockResolvedValue({
        id: 'demande-1',
        codeHache: bcrypt.hashSync('123456', 4),
        nbTentatives: 5,
      });

      await expect(
        service.reinitialiserMotDePasse({ identifiant: 'jean', code: '123456', nouveauMotDePasse: 'Nouveau123' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('change le mot de passe, ferme toutes les sessions et journalise', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.reinitialisationMotDePasse.findFirst.mockResolvedValue({
        id: 'demande-1',
        codeHache: bcrypt.hashSync('123456', 4),
        nbTentatives: 0,
      });

      await service.reinitialiserMotDePasse({ identifiant: 'jean', code: '123456', nouveauMotDePasse: 'Nouveau123' });

      const donnees = prisma.compte.update.mock.calls[0][0].data;
      expect(await bcrypt.compare('Nouveau123', donnees.motDePasseHache)).toBe(true);
      expect(sessions.revoquerToutesLesSessions).toHaveBeenCalledWith('compte-1', undefined, prisma);
      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ typeAction: TypeAction.MODIFICATION }),
        prisma,
      );
    });
  });
});
