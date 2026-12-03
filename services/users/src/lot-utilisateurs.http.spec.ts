import { INestApplication } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { NatureCompte, Prisma } from '@prisma/client';
import { AccountsModule } from './accounts/accounts.module';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { FiltreExceptions } from './common/filters/filtre-exceptions.filter';
import { creerPipeValidation } from './common/validation';
import { ConsentsModule } from './consents/consents.module';
import { JournalModule } from './journal/journal.module';
import { PrismaModule } from './prisma/prisma.module';
import { PrismaService } from './prisma/prisma.service';
import { creerCompte, creerPrismaFactice, hacheDeTest, MOT_DE_PASSE } from './testing/fabriques-spec';

// Test de bout en bout par HTTP, sans base de données : les vrais modules, les vraies gardes et le vrai
// format d'erreur sont assemblés comme dans AppModule ; seul PrismaService est remplacé par un faux.
// Il vérifie que routes, authentification, rôles, validation et statuts HTTP s'emboîtent avec le contrat.
describe('Lot utilisateurs : routes HTTP', () => {
  let app: INestApplication;
  let prisma: any;
  let jwt: JwtService;
  let url: string;

  beforeAll(async () => {
    prisma = creerPrismaFactice();
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          ignoreEnvFile: true,
          load: [() => ({ JWT_SECRET: 'secret-de-test', JWT_EXPIRES_IN: '15m' })],
        }),
        PrismaModule,
        JournalModule,
        AuthModule,
        AccountsModule,
        ConsentsModule,
        AdminModule,
      ],
      providers: [{ provide: APP_FILTER, useClass: FiltreExceptions }],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = module.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(creerPipeValidation());
    await app.listen(0);
    url = `${await app.getUrl()}/api`.replace('[::1]', 'localhost');
    jwt = module.get(JwtService, { strict: false });
  });

  afterAll(() => app.close());

  beforeEach(async () => {
    jest.clearAllMocks();
    prisma.compte.findMany.mockResolvedValue([]);
    prisma.compte.count.mockResolvedValue(0);
    prisma.consentement.findMany.mockResolvedValue([]);
    prisma.droitAcces.findMany.mockResolvedValue([]);
    prisma.session.updateMany.mockResolvedValue({ count: 1 });
  });

  // Ouvre une session de test pour un compte et renvoie son jeton d'accès (JwtStrategy relit la session en base)
  async function connecterEn(nature: NatureCompte, id = 5): Promise<string> {
    const compte = creerCompte({ id, nature, motDePasseHache: await hacheDeTest() });
    prisma.session.findUnique.mockResolvedValue({
      id: 1,
      compteId: id,
      dateRevocation: null,
      dateExpiration: new Date(Date.now() + 3_600_000),
      compte,
    });
    prisma.compte.findUnique.mockResolvedValue(compte);
    return jwt.signAsync({ sub: String(id), sid: 1, nature, droits: [], langue: 'FR' });
  }

  async function appeler(methode: string, chemin: string, options: { jeton?: string; corps?: unknown } = {}) {
    const reponse = await fetch(`${url}${chemin}`, {
      method: methode,
      headers: {
        'content-type': 'application/json',
        ...(options.jeton ? { authorization: `Bearer ${options.jeton}` } : {}),
      },
      body: options.corps === undefined || methode === 'GET' ? undefined : JSON.stringify(options.corps),
    });
    const texte = await reponse.text();
    return { statut: reponse.status, corps: texte ? JSON.parse(texte) : undefined };
  }

  describe('authentification et rôles', () => {
    it.each([
      ['GET', '/accounts/me'],
      ['PATCH', '/accounts/me'],
      ['PATCH', '/accounts/me/password'],
      ['GET', '/accounts/me/consents'],
      ['PUT', '/accounts/me/consents/COLLECTE_POSITION'],
      ['GET', '/admin/accounts'],
      ['POST', '/admin/accounts'],
      ['GET', '/admin/accounts/1'],
      ['PATCH', '/admin/accounts/1'],
      ['PUT', '/admin/accounts/1/password'],
    ])('%s %s sans jeton : 401 UNAUTHENTICATED', async (methode, chemin) => {
      const { statut, corps } = await appeler(methode, chemin, { corps: {} });
      expect(statut).toBe(401);
      expect(corps).toMatchObject({ code: 'UNAUTHENTICATED' });
    });

    it('les routes d’administration refusent un conducteur (403 FORBIDDEN)', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      for (const [methode, chemin] of [['GET', '/admin/accounts'], ['GET', '/admin/accounts/1'], ['POST', '/admin/accounts']]) {
        const { statut, corps } = await appeler(methode, chemin, { jeton, corps: {} });
        expect(statut).toBe(403);
        expect(corps).toMatchObject({ code: 'FORBIDDEN' });
      }
    });

    it.each([NatureCompte.ADMINISTRATEUR, NatureCompte.INSTITUTION, NatureCompte.ENTREPRISE])(
      'les consentements refusent un compte %s (403 FORBIDDEN)',
      async (nature) => {
        const jeton = await connecterEn(nature);
        const { statut, corps } = await appeler('GET', '/accounts/me/consents', { jeton });
        expect(statut).toBe(403);
        expect(corps).toMatchObject({ code: 'FORBIDDEN' });
      },
    );
  });

  describe('mon compte', () => {
    it('GET /accounts/me : 200 avec le Compte du contrat, sans mot de passe', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      const { statut, corps } = await appeler('GET', '/accounts/me', { jeton });
      expect(statut).toBe(200);
      expect(corps).toMatchObject({ idCompte: 5, identifiant: 'jean', nature: 'CONDUCTEUR', statut: 'ACTIF', droits: [] });
      expect(Object.keys(corps)).not.toContain('motDePasseHache');
    });

    it('un administrateur voit aussi son profil', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      expect((await appeler('GET', '/accounts/me', { jeton })).statut).toBe(200);
    });

    it('PATCH /accounts/me : 200 et met à jour le nom', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      prisma.compte.update.mockResolvedValue(creerCompte({ nom: 'Jean P.' }));
      const { statut, corps } = await appeler('PATCH', '/accounts/me', { jeton, corps: { nom: '  Jean P.  ' } });
      expect(statut).toBe(200);
      expect(corps.nom).toBe('Jean P.');
      expect(prisma.compte.update.mock.calls[0][0].data).toEqual({ nom: 'Jean P.' });
    });

    it('PATCH /accounts/me : 400 pour un champ propre à une autre nature', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      const { statut, corps } = await appeler('PATCH', '/accounts/me', { jeton, corps: { raisonSociale: 'X SARL' } });
      expect(statut).toBe(400);
      expect(corps).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'raisonSociale' }] });
    });

    it.each([['nature', 'ADMINISTRATEUR'], ['statut', 'ACTIF'], ['identifiant', 'autre'], ['inconnu', 1]])(
      'PATCH /accounts/me : 400 si le corps contient le champ non modifiable « %s »',
      async (champ, valeur) => {
        const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
        const { statut, corps } = await appeler('PATCH', '/accounts/me', { jeton, corps: { [champ]: valeur } });
        expect(statut).toBe(400);
        expect(corps.code).toBe('VALIDATION_ERROR');
      },
    );

    it('PATCH /accounts/me : 400 avec le détail quand le nom est trop court', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      const { statut, corps } = await appeler('PATCH', '/accounts/me', { jeton, corps: { nom: 'J' } });
      expect(statut).toBe(400);
      expect(corps.details).toEqual([{ champ: 'nom', message: expect.any(String) }]);
    });

    it('PATCH /accounts/me/password : 204, sessions révoquées et opération journalisée', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      const { statut, corps } = await appeler('PATCH', '/accounts/me/password', {
        jeton,
        corps: { motDePasseActuel: MOT_DE_PASSE, nouveauMotDePasse: 'NouveauMdp456' },
      });
      expect(statut).toBe(204);
      expect(corps).toBeUndefined();
      expect(prisma.session.updateMany).toHaveBeenCalledWith({
        where: { compteId: 5, dateRevocation: null },
        data: { dateRevocation: expect.any(Date) },
      });
      expect(prisma.journalOperation.create).toHaveBeenCalledTimes(1);
    });

    it('PATCH /accounts/me/password : 400 INVALID_CURRENT_PASSWORD avec un mauvais mot de passe actuel', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      const { statut, corps } = await appeler('PATCH', '/accounts/me/password', {
        jeton,
        corps: { motDePasseActuel: 'faux-mot-de-passe', nouveauMotDePasse: 'NouveauMdp456' },
      });
      expect(statut).toBe(400);
      expect(corps).toMatchObject({ code: 'INVALID_CURRENT_PASSWORD' });
    });

    it('PATCH /accounts/me/password : 400 VALIDATION_ERROR quand le nouveau mot de passe est trop court', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      const { statut, corps } = await appeler('PATCH', '/accounts/me/password', {
        jeton,
        corps: { motDePasseActuel: MOT_DE_PASSE, nouveauMotDePasse: 'court' },
      });
      expect(statut).toBe(400);
      expect(corps).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'nouveauMotDePasse' }] });
    });
  });

  describe('consentements', () => {
    it('GET /accounts/me/consents : 200 avec les trois objets', async () => {
      const jeton = await connecterEn(NatureCompte.UTILISATEUR);
      const { statut, corps } = await appeler('GET', '/accounts/me/consents', { jeton });
      expect(statut).toBe(200);
      expect(corps.items.map((c: { objet: string }) => c.objet)).toEqual(['COLLECTE_POSITION', 'DONNEES_CONDUITE', 'PARTAGE_SCORE']);
      expect(corps.items[0]).toEqual({ objet: 'COLLECTE_POSITION', statut: 'RETIRE', dateOctroi: null, dateRetrait: null, entrepriseId: null });
    });

    it('PUT /accounts/me/consents/COLLECTE_POSITION : 200 quand on accorde', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      prisma.consentement.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          { id: 1, compteId: 5, objet: 'COLLECTE_POSITION', statut: 'ACCORDE', dateOctroi: new Date('2026-12-02T10:00:00Z'), dateRetrait: null, entrepriseBeneficiaireId: null },
        ]);
      const { statut, corps } = await appeler('PUT', '/accounts/me/consents/COLLECTE_POSITION', { jeton, corps: { statut: 'ACCORDE' } });
      expect(statut).toBe(200);
      expect(corps).toMatchObject({ objet: 'COLLECTE_POSITION', statut: 'ACCORDE', dateOctroi: '2026-12-02T10:00:00.000Z' });
    });

    it('PUT PARTAGE_SCORE sans entrepriseId : 400 VALIDATION_ERROR', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      const { statut, corps } = await appeler('PUT', '/accounts/me/consents/PARTAGE_SCORE', { jeton, corps: { statut: 'ACCORDE' } });
      expect(statut).toBe(400);
      expect(corps).toMatchObject({ code: 'VALIDATION_ERROR', details: [{ champ: 'entrepriseId' }] });
    });

    it('PUT avec un objet inconnu : 400 ; avec un statut invalide : 400', async () => {
      const jeton = await connecterEn(NatureCompte.CONDUCTEUR);
      expect((await appeler('PUT', '/accounts/me/consents/AUTRE', { jeton, corps: { statut: 'ACCORDE' } })).statut).toBe(400);
      const { statut, corps } = await appeler('PUT', '/accounts/me/consents/COLLECTE_POSITION', { jeton, corps: { statut: 'PEUT-ETRE' } });
      expect(statut).toBe(400);
      expect(corps.details).toEqual([{ champ: 'statut', message: expect.any(String) }]);
    });
  });

  describe('administration des comptes', () => {
    const corpsConducteur = {
      nature: 'CONDUCTEUR',
      nom: 'Jean Mballa',
      identifiant: 'Jean.Mballa',
      contact: '+237670000000',
      motDePasse: 'MotDePasse123',
      langue: 'FR',
    };

    it('GET /admin/accounts : 200 avec {items, page, pageSize, total}', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      prisma.compte.count.mockResolvedValue(1);
      prisma.compte.findMany.mockResolvedValue([creerCompte({ id: 7 })]);
      const { statut, corps } = await appeler('GET', '/admin/accounts?nature=CONDUCTEUR&statut=ACTIF&q=jean&page=2&pageSize=10', { jeton });
      expect(statut).toBe(200);
      expect(corps).toMatchObject({ page: 2, pageSize: 10, total: 1 });
      expect(corps.items[0].idCompte).toBe(7);
      expect(prisma.compte.findMany.mock.calls[0][0]).toMatchObject({ skip: 10, take: 10 });
    });

    it.each(['page=0', 'page=abc', 'pageSize=0', 'pageSize=101', 'nature=ROBOT', 'statut=SUPPRIME', 'statut=INCONNU', 'inconnu=1'])(
      'GET /admin/accounts?%s : 400 VALIDATION_ERROR',
      async (requete) => {
        const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
        const { statut, corps } = await appeler('GET', `/admin/accounts?${requete}`, { jeton });
        expect(statut).toBe(400);
        expect(corps.code).toBe('VALIDATION_ERROR');
      },
    );

    it('GET /admin/accounts/{id} : 200, 404 si inconnu, 400 si l’identifiant n’est pas un entier', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      prisma.compte.findUnique.mockResolvedValueOnce(creerCompte({ id: 7 }));
      expect((await appeler('GET', '/admin/accounts/7', { jeton })).corps.idCompte).toBe(7);

      prisma.compte.findUnique.mockResolvedValueOnce(null);
      const introuvable = await appeler('GET', '/admin/accounts/999999', { jeton });
      expect(introuvable.statut).toBe(404);
      expect(introuvable.corps).toMatchObject({ code: 'NOT_FOUND' });

      const invalide = await appeler('GET', '/admin/accounts/abc', { jeton });
      expect(invalide.statut).toBe(400);
      expect(invalide.corps.code).toBe('VALIDATION_ERROR');
    });

    it('POST /admin/accounts : 201 avec le Compte créé, identifiant mis en minuscules, journal CREATION', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      prisma.compte.create.mockImplementation(({ data }: any) => Promise.resolve(creerCompte({ id: 42, ...data, droits: [] })));
      const { statut, corps } = await appeler('POST', '/admin/accounts', { jeton, corps: corpsConducteur });
      expect(statut).toBe(201);
      expect(corps).toMatchObject({ idCompte: 42, identifiant: 'jean.mballa', nature: 'CONDUCTEUR', statut: 'ACTIF' });
      expect(prisma.journalOperation.create.mock.calls[0][0].data).toMatchObject({ auteurId: 1, typeAction: 'CREATION', idCible: '42' });
    });

    it('POST /admin/accounts : 409 CONFLICT quand l’identifiant est pris', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      prisma.compte.create.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('unique', { code: 'P2002', clientVersion: '5' }));
      const { statut, corps } = await appeler('POST', '/admin/accounts', { jeton, corps: corpsConducteur });
      expect(statut).toBe(409);
      expect(corps).toMatchObject({ code: 'CONFLICT' });
    });

    it('POST /admin/accounts : 400 avec le détail des champs manquants (institution sans nomInstitution, mot de passe court)', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      const { statut, corps } = await appeler('POST', '/admin/accounts', {
        jeton,
        corps: { ...corpsConducteur, nature: 'INSTITUTION', motDePasse: 'court' },
      });
      expect(statut).toBe(400);
      expect(corps.code).toBe('VALIDATION_ERROR');
      const champs = corps.details.map((d: { champ: string }) => d.champ);
      expect(champs).toEqual(expect.arrayContaining(['motDePasse', 'nomInstitution', 'typeInstitution']));
    });

    it('POST /admin/accounts : 400 pour un code de droit hors catalogue', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      const { statut, corps } = await appeler('POST', '/admin/accounts', {
        jeton,
        corps: { ...corpsConducteur, nature: 'ENTREPRISE', raisonSociale: 'X SARL', secteurActivite: 'Transport', codesDroits: ['COMPTES_GERER'] },
      });
      expect(statut).toBe(400);
      expect(corps.details).toEqual([{ champ: 'codesDroits', message: expect.stringContaining('Chaque droit') }]);
    });

    it('PATCH /admin/accounts/{id} : 200 et journal MODIFICATION', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      prisma.compte.findUnique.mockResolvedValue(creerCompte({ id: 9 }));
      prisma.compte.update.mockResolvedValue(creerCompte({ id: 9, nom: 'Nouveau Nom' }));
      const { statut, corps } = await appeler('PATCH', '/admin/accounts/9', { jeton, corps: { nom: 'Nouveau Nom' } });
      expect(statut).toBe(200);
      expect(corps.nom).toBe('Nouveau Nom');
      expect(prisma.journalOperation.create.mock.calls[0][0].data).toMatchObject({ typeAction: 'MODIFICATION', idCible: '9' });
    });

    it('PATCH /admin/accounts/{id} : 404 si le compte n’existe pas', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      prisma.compte.findUnique.mockResolvedValue(null);
      const { statut, corps } = await appeler('PATCH', '/admin/accounts/999', { jeton, corps: { nom: 'Zoé Test' } });
      expect(statut).toBe(404);
      expect(corps.code).toBe('NOT_FOUND');
    });

    it('PUT /admin/accounts/{id}/password : 204, et le mot de passe n’est écrit nulle part en clair', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      prisma.compte.findUnique.mockResolvedValue({ id: 9, statut: 'ACTIF' });
      const { statut } = await appeler('PUT', '/admin/accounts/9/password', { jeton, corps: { nouveauMotDePasse: 'NouveauMdp456' } });
      expect(statut).toBe(204);
      expect(JSON.stringify(prisma.journalOperation.create.mock.calls)).not.toContain('NouveauMdp456');
      expect(prisma.compte.update.mock.calls[0][0].data.motDePasseHache).not.toBe('NouveauMdp456');
    });

    it('PUT /admin/accounts/{id}/password : 400 quand le mot de passe est trop court', async () => {
      const jeton = await connecterEn(NatureCompte.ADMINISTRATEUR, 1);
      const { statut, corps } = await appeler('PUT', '/admin/accounts/9/password', { jeton, corps: { nouveauMotDePasse: 'court' } });
      expect(statut).toBe(400);
      expect(corps.code).toBe('VALIDATION_ERROR');
    });
  });
});
