import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { NatureCompte, ObjetConsentement, Prisma, StatutCompte, TypeAction } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { CompteApi, codesDroits, formaterCompte } from '../common/compte.formateur';
import {
  DUREE_CODE_REINITIALISATION_MINUTES,
  MAX_CODES_PAR_HEURE,
  MAX_ECHECS_CONNEXION,
  MAX_TENTATIVES_CODE,
  TOURS_BCRYPT,
} from '../common/constantes';
import { CodeErreur, ErreurApi, HTTP_VERROUILLE } from '../common/erreurs';
import { hacherMotDePasse, verifierMotDePasse } from '../common/mot-de-passe';
import {
  CompteAvecDroits,
  CompteComplet,
  ContenuJeton,
  INCLURE_COMPTE,
  INCLURE_DROITS,
  STATUTS_SESSION_AUTORISES,
} from '../common/types/compte.types';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConnexionDto } from './dto/connexion.dto';
import { InscriptionDto, NATURES_AVEC_CONSENTEMENT } from './dto/inscription.dto';
import { MotDePasseOublieDto } from './dto/mot-de-passe-oublie.dto';
import { ReinitialisationDto } from './dto/reinitialisation.dto';
import { SessionService } from './session.service';

// Schéma TokenPair du contrat
export interface PaireJetons {
  accessToken: string;
  refreshToken: string;
  tokenType: 'Bearer';
  expiresIn: number;
}

// Schéma Session du contrat : les jetons et le compte connecté
export interface ReponseSession extends PaireJetons {
  compte: CompteApi;
}

const MESSAGE_IDENTIFIANTS_INCORRECTS = 'Identifiant ou mot de passe incorrect.';
const MESSAGE_SESSION_INVALIDE = 'Session expirée ou fermée, veuillez vous reconnecter.';
const MESSAGE_CODE_INVALIDE = 'Code invalide ou expiré.';
const MESSAGE_DEMANDE_REINITIALISATION =
  'Si ce compte existe, un code de réinitialisation a été envoyé à son contact.';
const DUREE_BLOCAGE_MINUTES_PAR_DEFAUT = 15;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  // Haché factice : on compare un mot de passe même quand le compte n'existe pas,
  // pour que la durée de la réponse ne révèle pas l'existence d'un identifiant
  private readonly hacheFactice = hacherMotDePasse('lightway-compte-inexistant');

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly sessions: SessionService,
    private readonly journal: JournalService,
  ) {}

  // CU02 : crée le compte et renvoie le compte créé (aucune session n'est ouverte)
  async inscrire(dto: InscriptionDto): Promise<CompteApi> {
    const estOrganisation = dto.nature === NatureCompte.INSTITUTION || dto.nature === NatureCompte.ENTREPRISE;

    let compte: CompteComplet;
    try {
      compte = await this.prisma.compte.create({
        data: {
          identifiant: dto.identifiant,
          motDePasseHache: await hacherMotDePasse(dto.motDePasse),
          nom: dto.nom,
          contact: dto.contact ?? dto.identifiant,
          nature: dto.nature,
          langue: dto.langue,
          statut: estOrganisation ? StatutCompte.EN_ATTENTE_DROITS : StatutCompte.ACTIF,
          institution:
            dto.nature === NatureCompte.INSTITUTION
              ? { create: { nomInstitution: dto.nomInstitution, typeInstitution: dto.typeInstitution } }
              : undefined,
          entreprise:
            dto.nature === NatureCompte.ENTREPRISE
              ? { create: { raisonSociale: dto.raisonSociale, secteurActivite: dto.secteurActivite } }
              : undefined,
          // Le consentement à la collecte de la position est donné à l'inscription (CU05)
          consentements: NATURES_AVEC_CONSENTEMENT.includes(dto.nature)
            ? { create: { objet: ObjetConsentement.COLLECTE_POSITION } }
            : undefined,
        },
        include: INCLURE_COMPTE,
      });
    } catch (erreur) {
      if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002') {
        throw new ErreurApi(HttpStatus.CONFLICT, CodeErreur.CONFLICT, 'Cet identifiant est déjà utilisé.');
      }
      throw erreur;
    }

    // CU02-6b : l'administrateur retrouve les comptes à valider dans le journal
    if (estOrganisation) {
      await this.journal.journaliser({
        auteurId: compte.id,
        typeAction: TypeAction.CREATION,
        typeCible: 'COMPTE',
        idCible: String(compte.id),
        detail: `Inscription ${dto.nature} en attente d'attribution des droits`,
      });
    }

    return formaterCompte(compte);
  }

  // CU01 : vérifie l'identifiant et le mot de passe, avec blocage temporaire après 5 échecs (BF-S16)
  async connecter(dto: ConnexionDto, appareil?: string): Promise<ReponseSession> {
    let compte = await this.prisma.compte.findUnique({
      where: { identifiant: dto.identifiant },
      include: INCLURE_COMPTE,
    });

    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      await verifierMotDePasse(dto.motDePasse, await this.hacheFactice);
      throw this.erreurIdentifiants();
    }

    if (compte.statut === StatutCompte.BLOQUE) {
      const motif = compte.motifBlocage ? ` Motif : ${compte.motifBlocage}` : '';
      throw new ErreurApi(HttpStatus.FORBIDDEN, CodeErreur.ACCOUNT_BLOCKED, `Ce compte est bloqué.${motif}`);
    }

    if (compte.statut === StatutCompte.BLOQUE_TEMPORAIREMENT) {
      if (compte.bloqueJusquA && compte.bloqueJusquA > new Date()) {
        throw this.erreurBlocageTemporaire(compte.bloqueJusquA);
      }
      compte = await this.leverBlocageTemporaire(compte);
    }

    if (!(await verifierMotDePasse(dto.motDePasse, compte.motDePasseHache))) {
      await this.enregistrerEchecConnexion(compte.id);
    }

    compte = await this.prisma.compte.update({
      where: { id: compte.id },
      data: { nbEchecsConnexion: 0, derniereConnexion: new Date() },
      include: INCLURE_COMPTE,
    });

    if (compte.nature === NatureCompte.ADMINISTRATEUR) {
      await this.journal.journaliser({
        auteurId: compte.id,
        typeAction: TypeAction.CONNEXION_ADMIN,
        typeCible: 'COMPTE',
        idCible: String(compte.id),
      });
    }

    const { sessionId, jeton } = await this.sessions.creerSession(compte.id, appareil);
    const jetons = await this.construirePaireJetons(compte, sessionId, jeton);
    return { ...jetons, compte: formaterCompte(compte) };
  }

  // Délivre un nouveau couple de jetons ; l'ancien jeton de rafraîchissement est invalidé
  async rafraichir(jetonRafraichissement: string): Promise<PaireJetons> {
    const session = await this.sessions.trouverSessionValide(jetonRafraichissement);
    if (!session) {
      throw this.erreurSession();
    }

    if (!STATUTS_SESSION_AUTORISES.includes(session.compte.statut)) {
      await this.sessions.revoquerSession(session.id);
      throw new ErreurApi(
        HttpStatus.UNAUTHORIZED,
        CodeErreur.UNAUTHENTICATED,
        "Ce compte n'est plus autorisé à se connecter.",
      );
    }

    const nouveauJeton = await this.sessions.renouvelerJeton(session.id, jetonRafraichissement);
    if (!nouveauJeton) {
      throw this.erreurSession();
    }

    return this.construirePaireJetons(session.compte, session.id, nouveauJeton);
  }

  // Révoque le jeton de rafraîchissement fourni. Sans effet s'il est inconnu ou déjà révoqué :
  // la réponse est toujours 204, la déconnexion étant le résultat attendu dans tous les cas.
  async deconnecter(jetonRafraichissement: string): Promise<void> {
    await this.sessions.revoquerParJeton(jetonRafraichissement);
  }

  // Génère un code à 6 chiffres ; la réponse est identique que le compte existe ou non
  async demanderReinitialisation(dto: MotDePasseOublieDto): Promise<{ message: string }> {
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const codeHache = await bcrypt.hash(code, TOURS_BCRYPT);

    const compte = await this.prisma.compte.findUnique({ where: { identifiant: dto.identifiant } });
    const peutReinitialiser =
      compte && compte.statut !== StatutCompte.SUPPRIME && compte.statut !== StatutCompte.BLOQUE;

    if (peutReinitialiser && (await this.peutDemanderUnCode(compte.id))) {
      const maintenant = new Date();
      await this.prisma.$transaction([
        // Un seul code valide à la fois : les précédents sont annulés
        this.prisma.reinitialisationMotDePasse.updateMany({
          where: { compteId: compte.id, dateUtilisation: null },
          data: { dateUtilisation: maintenant },
        }),
        this.prisma.reinitialisationMotDePasse.create({
          data: {
            compteId: compte.id,
            codeHache,
            dateExpiration: new Date(maintenant.getTime() + DUREE_CODE_REINITIALISATION_MINUTES * 60 * 1000),
          },
        }),
      ]);
      this.envoyerCode(compte.identifiant, compte.contact, code);
    }

    return { message: MESSAGE_DEMANDE_REINITIALISATION };
  }

  // Vérifie le code puis change le mot de passe et ferme toutes les sessions du compte
  async reinitialiserMotDePasse(dto: ReinitialisationDto): Promise<{ message: string }> {
    const compte = await this.prisma.compte.findUnique({
      where: { identifiant: dto.identifiant },
      include: INCLURE_DROITS,
    });
    const demande = compte
      ? await this.prisma.reinitialisationMotDePasse.findFirst({
          where: { compteId: compte.id, dateUtilisation: null, dateExpiration: { gt: new Date() } },
          orderBy: { dateCreation: 'desc' },
        })
      : null;

    if (
      !compte ||
      !demande ||
      demande.nbTentatives >= MAX_TENTATIVES_CODE ||
      compte.statut === StatutCompte.SUPPRIME ||
      compte.statut === StatutCompte.BLOQUE
    ) {
      throw this.erreurCode();
    }

    if (!(await bcrypt.compare(dto.code, demande.codeHache))) {
      await this.prisma.reinitialisationMotDePasse.update({
        where: { id: demande.id },
        data: { nbTentatives: { increment: 1 } },
      });
      throw this.erreurCode();
    }

    const motDePasseHache = await hacherMotDePasse(dto.nouveauMotDePasse);
    await this.prisma.$transaction(async (transaction) => {
      // Condition sur dateUtilisation : un même code ne peut pas servir deux fois en parallèle
      const utilisation = await transaction.reinitialisationMotDePasse.updateMany({
        where: { id: demande.id, dateUtilisation: null },
        data: { dateUtilisation: new Date() },
      });
      if (utilisation.count !== 1) {
        throw this.erreurCode();
      }

      await transaction.compte.update({
        where: { id: compte.id },
        data: {
          motDePasseHache,
          nbEchecsConnexion: 0,
          // Le titulaire a prouvé qu'il contrôle le compte : le blocage temporaire est levé
          ...(compte.statut === StatutCompte.BLOQUE_TEMPORAIREMENT
            ? { statut: this.statutApresBlocage(compte), bloqueJusquA: null }
            : {}),
        },
      });
      await this.sessions.revoquerToutesLesSessions(compte.id, undefined, transaction);
      await this.journal.journaliser(
        {
          auteurId: compte.id,
          typeAction: TypeAction.MODIFICATION,
          typeCible: 'COMPTE',
          idCible: String(compte.id),
          detail: 'Réinitialisation du mot de passe',
        },
        transaction,
      );
    });

    return { message: 'Mot de passe réinitialisé. Veuillez vous reconnecter.' };
  }

  // Compte un échec de connexion et bloque temporairement le compte au 5e échec consécutif
  private async enregistrerEchecConnexion(compteId: number): Promise<never> {
    const compte = await this.prisma.compte.update({
      where: { id: compteId },
      data: { nbEchecsConnexion: { increment: 1 } },
    });

    if (compte.nbEchecsConnexion >= MAX_ECHECS_CONNEXION) {
      const bloqueJusquA = new Date(Date.now() + this.dureeBlocageMinutes() * 60 * 1000);
      // Condition sur le statut : deux échecs simultanés ne bloquent et ne journalisent qu'une fois
      const blocage = await this.prisma.compte.updateMany({
        where: {
          id: compteId,
          statut: { in: [StatutCompte.ACTIF, StatutCompte.EN_ATTENTE_DROITS] },
        },
        data: { statut: StatutCompte.BLOQUE_TEMPORAIREMENT, bloqueJusquA },
      });
      if (blocage.count === 1) {
        await this.journal.journaliser({
          auteurId: null,
          typeAction: TypeAction.BLOCAGE,
          typeCible: 'COMPTE',
          idCible: String(compteId),
          detail: `Blocage temporaire après ${MAX_ECHECS_CONNEXION} échecs de connexion`,
        });
      }
      throw this.erreurBlocageTemporaire(bloqueJusquA);
    }

    throw this.erreurIdentifiants();
  }

  // Remet un compte dont le blocage temporaire a expiré dans son statut normal
  private async leverBlocageTemporaire(compte: CompteComplet): Promise<CompteComplet> {
    return this.prisma.compte.update({
      where: { id: compte.id },
      data: { statut: this.statutApresBlocage(compte), bloqueJusquA: null, nbEchecsConnexion: 0 },
      include: INCLURE_COMPTE,
    });
  }

  // Statut à rétablir après un blocage temporaire : une organisation sans droits reste en attente
  private statutApresBlocage(compte: CompteAvecDroits): StatutCompte {
    const estOrganisation =
      compte.nature === NatureCompte.INSTITUTION || compte.nature === NatureCompte.ENTREPRISE;
    return estOrganisation && compte.droits.length === 0 ? StatutCompte.EN_ATTENTE_DROITS : StatutCompte.ACTIF;
  }

  // Limite le nombre de codes demandés par heure, pour freiner les essais au hasard
  private async peutDemanderUnCode(compteId: number): Promise<boolean> {
    const codesRecents = await this.prisma.reinitialisationMotDePasse.count({
      where: { compteId, dateCreation: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    return codesRecents < MAX_CODES_PAR_HEURE;
  }

  // Signe le jeton d'accès et l'associe au jeton de rafraîchissement (schéma TokenPair)
  private async construirePaireJetons(
    compte: CompteAvecDroits,
    sessionId: number,
    jetonRafraichissement: string,
  ): Promise<PaireJetons> {
    const contenu: ContenuJeton = {
      sub: String(compte.id),
      sid: sessionId,
      nature: compte.nature,
      droits: codesDroits(compte),
      langue: compte.langue,
    };
    const accessToken = await this.jwt.signAsync(contenu);
    const { iat, exp } = this.jwt.decode(accessToken) as { iat: number; exp: number };

    return { accessToken, refreshToken: jetonRafraichissement, tokenType: 'Bearer', expiresIn: exp - iat };
  }

  private erreurIdentifiants(): ErreurApi {
    return new ErreurApi(HttpStatus.UNAUTHORIZED, CodeErreur.INVALID_CREDENTIALS, MESSAGE_IDENTIFIANTS_INCORRECTS);
  }

  private erreurSession(): ErreurApi {
    return new ErreurApi(HttpStatus.UNAUTHORIZED, CodeErreur.UNAUTHENTICATED, MESSAGE_SESSION_INVALIDE);
  }

  private erreurCode(): ErreurApi {
    return new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, MESSAGE_CODE_INVALIDE);
  }

  // Erreur 423 renvoyée tant que le compte est bloqué temporairement
  private erreurBlocageTemporaire(bloqueJusquA: Date): ErreurApi {
    const retryAfterSeconds = Math.max(1, Math.ceil((bloqueJusquA.getTime() - Date.now()) / 1000));
    return new ErreurApi(
      HTTP_VERROUILLE,
      CodeErreur.ACCOUNT_TEMPORARILY_LOCKED,
      `Trop d’échecs de connexion. Réessayez après ${bloqueJusquA.toISOString()}.`,
      { retryAfterSeconds },
    );
  }

  // Durée du blocage temporaire (DUREE_BLOCAGE_MINUTES, 15 minutes par défaut)
  private dureeBlocageMinutes(): number {
    const minutes = Number(this.config.get('DUREE_BLOCAGE_MINUTES'));
    return Number.isFinite(minutes) && minutes > 0 ? minutes : DUREE_BLOCAGE_MINUTES_PAR_DEFAUT;
  }

  // Transmet le code au titulaire du compte.
  // À FAIRE : brancher un fournisseur SMS ou e-mail ; en attendant, le code n'est affiché qu'en développement.
  private envoyerCode(identifiant: string, contact: string | null, code: string): void {
    if (this.config.get('NODE_ENV') !== 'production') {
      this.logger.warn(`[DEV] Code de réinitialisation pour ${identifiant} (${contact ?? 'sans contact'}) : ${code}`);
    }
  }
}
