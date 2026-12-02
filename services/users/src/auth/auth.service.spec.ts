import { HttpException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Langue, NatureCompte, ObjetConsentement, Prisma, StatutCompte, TypeAction } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { CodeErreur } from '../common/erreurs';
import { hacherMotDePasse, verifierMotDePasse } from '../common/mot-de-passe';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';
import { InscriptionDto } from './dto/inscription.dto';
import { SessionService } from './session.service';

const MOT_DE_PASSE = 'MotDePasse123';
let HASH: string;

beforeAll(async () => {
  HASH = await hacherMotDePasse(MOT_DE_PASSE);
});

// Construit un compte de test complet (droits, institution, entreprise)
function creerCompte(surcharge: Partial<Record<string, unknown>> = {}) {
  return {
    id: 1,
    identifiant: 'jean',
    motDePasseHache: HASH,
    nom: 'Jean',
    contact: '+237670000000',
    nature: NatureCompte.CONDUCTEUR,
    langue: Langue.FR,
    statut: StatutCompte.ACTIF,
    nbEchecsConnexion: 0,
    bloqueJusquA: null,
    motifBlocage: null,
    derniereConnexion: null,
    dateSuppression: null,
    reputation: 0,
    dateCreation: new Date('2026-12-01T10:00:00.000Z'),
    dateModification: new Date(),
    droits: [],
    institution: null,
    entreprise: null,
    ...surcharge,
  } as any;
}

// Inscription valide d'un conducteur, modifiable par test
function inscription(surcharge: Partial<InscriptionDto> = {}): InscriptionDto {
  return {
    nature: NatureCompte.CONDUCTEUR,
    identifiant: 'jean',
    motDePasse: MOT_DE_PASSE,
    nom: 'Jean',
    contact: '+237670000000',
    langue: Langue.FR,
    consentementPosition: true,
    ...surcharge,
  } as InscriptionDto;
}

// Capture l'erreur levée par une promesse
async function erreurDe(promesse: Promise<unknown>): Promise<HttpException> {
  return promesse.then(
    () => {
      throw new Error('Une erreur était attendue');
    },
    (erreur) => erreur,
  );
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
      creerSession: jest.fn().mockResolvedValue({ sessionId: 7, jeton: 'jeton-rafraichissement' }),
      trouverSessionValide: jest.fn(),
      renouvelerJeton: jest.fn(),
      revoquerSession: jest.fn(),
      revoquerParJeton: jest.fn(),
      revoquerToutesLesSessions: jest.fn(),
    } as any;
    journal = { journaliser: jest.fn() };

    const config = { get: jest.fn().mockReturnValue(undefined) } as unknown as ConfigService;
    const jwt = new JwtService({ secret: 'secret-de-test', signOptions: { expiresIn: '15m' } });
    service = new AuthService(
      prisma as PrismaService,
      jwt,
      config,
      sessions as unknown as SessionService,
      journal as unknown as JournalService,
    );
  });

  describe('inscrire', () => {
    it('crée un conducteur actif avec son consentement et renvoie le compte au format du contrat', async () => {
      prisma.compte.create.mockImplementation(({ data }) => Promise.resolve(creerCompte({ ...data, id: 12 })));

      const compte = await service.inscrire(inscription());

      const donnees = prisma.compte.create.mock.calls[0][0].data;
      expect(donnees.statut).toBe(StatutCompte.ACTIF);
      expect(donnees.consentements).toEqual({ create: { objet: ObjetConsentement.COLLECTE_POSITION } });
      expect(await verifierMotDePasse(MOT_DE_PASSE, donnees.motDePasseHache)).toBe(true);
      expect(compte).toEqual({
        idCompte: 12,
        identifiant: 'jean',
        nom: 'Jean',
        contact: '+237670000000',
        nature: NatureCompte.CONDUCTEUR,
        langue: Langue.FR,
        statut: StatutCompte.ACTIF,
        dateCreation: '2026-12-01T10:00:00.000Z',
        reputation: 0,
        nomInstitution: null,
        typeInstitution: null,
        raisonSociale: null,
        secteurActivite: null,
        droits: [],
      });
      expect(sessions.creerSession).not.toHaveBeenCalled();
      expect(journal.journaliser).not.toHaveBeenCalled();
    });

    it('met une institution en attente de droits, sans consentement, et le journalise', async () => {
      prisma.compte.create.mockImplementation(({ data }) =>
        Promise.resolve(
          creerCompte({
            ...data,
            institution: { nomInstitution: 'Ministère des Travaux publics', typeInstitution: 'Ministère' },
          }),
        ),
      );

      const compte = await service.inscrire(
        inscription({
          nature: NatureCompte.INSTITUTION,
          consentementPosition: undefined,
          nomInstitution: 'Ministère des Travaux publics',
          typeInstitution: 'Ministère',
        }),
      );

      const donnees = prisma.compte.create.mock.calls[0][0].data;
      expect(donnees.statut).toBe(StatutCompte.EN_ATTENTE_DROITS);
      expect(donnees.consentements).toBeUndefined();
      expect(compte.nomInstitution).toBe('Ministère des Travaux publics');
      expect(compte.reputation).toBeNull();
      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ typeAction: TypeAction.CREATION, idCible: '1' }),
      );
    });

    it('refuse un identifiant déjà utilisé (409 CONFLICT)', async () => {
      prisma.compte.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '5' }),
      );

      const erreur = await erreurDe(service.inscrire(inscription()));

      expect(erreur.getStatus()).toBe(409);
      expect(erreur.getResponse()).toEqual(expect.objectContaining({ code: CodeErreur.CONFLICT }));
    });
  });

  describe('connecter', () => {
    it('renvoie les jetons et le compte, et remet le compteur d’échecs à zéro', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ nbEchecsConnexion: 3 }));
      prisma.compte.update.mockResolvedValue(creerCompte());

      const reponse = await service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE });

      expect(prisma.compte.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ nbEchecsConnexion: 0 }) }),
      );
      expect(reponse).toEqual(
        expect.objectContaining({ refreshToken: 'jeton-rafraichissement', tokenType: 'Bearer', expiresIn: 900 }),
      );
      expect(reponse.compte.idCompte).toBe(1);
      expect(reponse.compte).not.toHaveProperty('motDePasseHache');
    });

    it('place l’identifiant du compte, la session et les droits dans le jeton d’accès', async () => {
      const compte = creerCompte({
        nature: NatureCompte.INSTITUTION,
        droits: [{ droit: { id: 3, code: 'DONNEES_OFFICIELLES_TRANSMETTRE', libelle: 'Transmettre' } }],
      });
      prisma.compte.findUnique.mockResolvedValue(compte);
      prisma.compte.update.mockResolvedValue(compte);

      const reponse = await service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE });

      const contenu = new JwtService({}).decode(reponse.accessToken);
      expect(contenu).toEqual(
        expect.objectContaining({ sub: '1', sid: 7, droits: ['DONNEES_OFFICIELLES_TRANSMETTRE'] }),
      );
      expect(reponse.compte.droits).toEqual([
        { idDroit: 3, code: 'DONNEES_OFFICIELLES_TRANSMETTRE', libelle: 'Transmettre' },
      ]);
    });

    it('refuse un identifiant inconnu (401 INVALID_CREDENTIALS)', async () => {
      prisma.compte.findUnique.mockResolvedValue(null);

      const erreur = await erreurDe(service.connecter({ identifiant: 'inconnu', motDePasse: 'x' }));

      expect(erreur.getStatus()).toBe(401);
      expect(erreur.getResponse()).toEqual(expect.objectContaining({ code: CodeErreur.INVALID_CREDENTIALS }));
    });

    it('compte un échec quand le mot de passe est faux', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.compte.update.mockResolvedValue(creerCompte({ nbEchecsConnexion: 1 }));

      const erreur = await erreurDe(service.connecter({ identifiant: 'jean', motDePasse: 'faux' }));

      expect(erreur.getResponse()).toEqual(expect.objectContaining({ code: CodeErreur.INVALID_CREDENTIALS }));
      expect(prisma.compte.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { nbEchecsConnexion: { increment: 1 } } }),
      );
      expect(sessions.creerSession).not.toHaveBeenCalled();
    });

    it('bloque temporairement le compte au 5e échec (423 avec retryAfterSeconds) et le journalise', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ nbEchecsConnexion: 4 }));
      prisma.compte.update.mockResolvedValue(creerCompte({ nbEchecsConnexion: 5 }));
      prisma.compte.updateMany.mockResolvedValue({ count: 1 });

      const erreur = await erreurDe(service.connecter({ identifiant: 'jean', motDePasse: 'faux' }));

      expect(erreur.getStatus()).toBe(423);
      expect(erreur.getResponse()).toEqual(
        expect.objectContaining({ code: CodeErreur.ACCOUNT_TEMPORARILY_LOCKED, retryAfterSeconds: 900 }),
      );
      expect(prisma.compte.updateMany.mock.calls[0][0].data.statut).toBe(StatutCompte.BLOQUE_TEMPORAIREMENT);
      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ auteurId: null, typeAction: TypeAction.BLOCAGE }),
      );
    });

    it('refuse un compte encore bloqué temporairement, même avec le bon mot de passe', async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({ statut: StatutCompte.BLOQUE_TEMPORAIREMENT, bloqueJusquA: new Date(Date.now() + 60_000) }),
      );

      const erreur = await erreurDe(service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE }));

      expect(erreur.getStatus()).toBe(423);
      expect((erreur.getResponse() as { retryAfterSeconds: number }).retryAfterSeconds).toBeLessThanOrEqual(60);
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

    it("refuse un compte bloqué par l'administrateur (403 ACCOUNT_BLOCKED) en indiquant le motif", async () => {
      prisma.compte.findUnique.mockResolvedValue(
        creerCompte({ statut: StatutCompte.BLOQUE, motifBlocage: 'Signalements abusifs' }),
      );

      const erreur = await erreurDe(service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE }));

      expect(erreur.getStatus()).toBe(403);
      expect(erreur.getResponse()).toEqual(
        expect.objectContaining({
          code: CodeErreur.ACCOUNT_BLOCKED,
          message: expect.stringContaining('Signalements abusifs'),
        }),
      );
    });

    it('refuse un compte supprimé comme un identifiant inconnu', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ statut: StatutCompte.SUPPRIME }));

      const erreur = await erreurDe(service.connecter({ identifiant: 'jean', motDePasse: MOT_DE_PASSE }));

      expect(erreur.getResponse()).toEqual(expect.objectContaining({ code: CodeErreur.INVALID_CREDENTIALS }));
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
    it('renvoie un nouveau couple de jetons, sans le compte', async () => {
      sessions.trouverSessionValide.mockResolvedValue({ id: 7, compte: creerCompte() } as any);
      sessions.renouvelerJeton.mockResolvedValue('nouveau-jeton');

      const reponse = await service.rafraichir('ancien-jeton');

      expect(sessions.renouvelerJeton).toHaveBeenCalledWith(7, 'ancien-jeton');
      expect(Object.keys(reponse).sort()).toEqual(['accessToken', 'expiresIn', 'refreshToken', 'tokenType']);
      expect(reponse.refreshToken).toBe('nouveau-jeton');
    });

    it('refuse un jeton inconnu, expiré ou révoqué (401 UNAUTHENTICATED)', async () => {
      sessions.trouverSessionValide.mockResolvedValue(null);

      const erreur = await erreurDe(service.rafraichir('jeton'));

      expect(erreur.getStatus()).toBe(401);
      expect(erreur.getResponse()).toEqual(expect.objectContaining({ code: CodeErreur.UNAUTHENTICATED }));
    });

    it('refuse un jeton déjà utilisé (rotation)', async () => {
      sessions.trouverSessionValide.mockResolvedValue({ id: 7, compte: creerCompte() } as any);
      sessions.renouvelerJeton.mockResolvedValue(null);

      const erreur = await erreurDe(service.rafraichir('jeton'));

      expect(erreur.getStatus()).toBe(401);
    });

    it('ferme la session si le compte a été bloqué entre-temps', async () => {
      sessions.trouverSessionValide.mockResolvedValue({
        id: 7,
        compte: creerCompte({ statut: StatutCompte.BLOQUE }),
      } as any);

      const erreur = await erreurDe(service.rafraichir('jeton'));

      expect(erreur.getStatus()).toBe(401);
      expect(sessions.revoquerSession).toHaveBeenCalledWith(7);
    });
  });

  describe('deconnecter', () => {
    it('révoque la session du jeton de rafraîchissement fourni', async () => {
      await service.deconnecter('jeton');

      expect(sessions.revoquerParJeton).toHaveBeenCalledWith('jeton');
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

    it('compte une tentative quand le code est faux (400 VALIDATION_ERROR)', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.reinitialisationMotDePasse.findFirst.mockResolvedValue({
        id: 5,
        codeHache: bcrypt.hashSync('123456', 4),
        nbTentatives: 0,
      });

      const erreur = await erreurDe(
        service.reinitialiserMotDePasse({ identifiant: 'jean', code: '000000', nouveauMotDePasse: 'Nouveau123' }),
      );

      expect(erreur.getStatus()).toBe(400);
      expect(erreur.getResponse()).toEqual(expect.objectContaining({ code: CodeErreur.VALIDATION_ERROR }));
      expect(prisma.reinitialisationMotDePasse.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { nbTentatives: { increment: 1 } } }),
      );
    });

    it('refuse un code après 5 tentatives, même correct', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.reinitialisationMotDePasse.findFirst.mockResolvedValue({
        id: 5,
        codeHache: bcrypt.hashSync('123456', 4),
        nbTentatives: 5,
      });

      const erreur = await erreurDe(
        service.reinitialiserMotDePasse({ identifiant: 'jean', code: '123456', nouveauMotDePasse: 'Nouveau123' }),
      );

      expect(erreur.getStatus()).toBe(400);
    });

    it('change le mot de passe, ferme toutes les sessions et journalise', async () => {
      prisma.compte.findUnique.mockResolvedValue(creerCompte());
      prisma.reinitialisationMotDePasse.findFirst.mockResolvedValue({
        id: 5,
        codeHache: bcrypt.hashSync('123456', 4),
        nbTentatives: 0,
      });

      await service.reinitialiserMotDePasse({ identifiant: 'jean', code: '123456', nouveauMotDePasse: 'Nouveau123' });

      const donnees = prisma.compte.update.mock.calls[0][0].data;
      expect(await verifierMotDePasse('Nouveau123', donnees.motDePasseHache)).toBe(true);
      expect(sessions.revoquerToutesLesSessions).toHaveBeenCalledWith(1, undefined, prisma);
      expect(journal.journaliser).toHaveBeenCalledWith(
        expect.objectContaining({ typeAction: TypeAction.MODIFICATION, idCible: '1' }),
        prisma,
      );
    });
  });
});
