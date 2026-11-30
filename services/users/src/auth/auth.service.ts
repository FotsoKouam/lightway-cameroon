import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { NatureCompte, Prisma, StatutCompte, TypeAction } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import {
  DUREE_CODE_REINITIALISATION_MINUTES,
  MAX_CODES_PAR_HEURE,
  MAX_ECHECS_CONNEXION,
  MAX_TENTATIVES_CODE,
  TOURS_BCRYPT,
} from '../common/constantes';
import {
  CompteAuthentifie,
  CompteAvecDroits,
  ContenuJeton,
  INCLURE_DROITS,
  STATUTS_SESSION_AUTORISES,
} from '../common/types/compte.types';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConnexionDto } from './dto/connexion.dto';
import { InscriptionDto } from './dto/inscription.dto';
import { MotDePasseOublieDto } from './dto/mot-de-passe-oublie.dto';
import { ReinitialisationDto } from './dto/reinitialisation.dto';
import { SessionService } from './session.service';

export interface CompteFormate {
  id: string;
  identifiant: string;
  nom: string;
  contact: string | null;
  nature: NatureCompte;
  langue: string;
  statut: StatutCompte;
  droits: string[];
}

export interface ReponseConnexion {
  jetonAcces: string;
  typeJeton: 'Bearer';
  expireDans: number;
  jetonRafraichissement: string;
  compte: CompteFormate;
}

const MESSAGE_IDENTIFIANTS_INCORRECTS = 'Identifiant ou mot de passe incorrect';
const MESSAGE_CODE_INVALIDE = 'Code invalide ou expiré';
const MESSAGE_DEMANDE_REINITIALISATION =
  'Si ce compte existe, un code de réinitialisation a été envoyé à son contact.';
const DUREE_BLOCAGE_MINUTES_PAR_DEFAUT = 15;
// 423 Locked (absent de l'enum HttpStatus de NestJS 10)
const CODE_HTTP_VERROUILLE = 423;

// Hachage factice : compare un mot de passe même quand le compte n'existe pas,
// pour que la durée de la réponse ne révèle pas l'existence d'un identifiant
const HASH_FACTICE = bcrypt.hashSync('lightway-compte-inexistant', TOURS_BCRYPT);

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly sessions: SessionService,
    private readonly journal: JournalService,
  ) {}

  // CU02 : crée le compte puis ouvre directement une session
  async inscrire(dto: InscriptionDto, appareil?: string): Promise<ReponseConnexion> {
    const estOrganisation = dto.nature === NatureCompte.INSTITUTION || dto.nature === NatureCompte.ENTREPRISE;

    let compte: CompteAvecDroits;
    try {
      compte = await this.prisma.compte.create({
        data: {
          identifiant: dto.identifiant,
          motDePasseHache: await bcrypt.hash(dto.motDePasse, TOURS_BCRYPT),
          nom: dto.nom,
          contact: dto.contact || null,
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
        },
        include: INCLURE_DROITS,
      });
    } catch (erreur) {
      if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002') {
        throw new ConflictException('Cet identifiant est déjà utilisé');
      }
      throw erreur;
    }

    // CU02-6b : l'administrateur retrouve les comptes à valider dans le journal
    if (estOrganisation) {
      await this.journal.journaliser({
        auteurId: compte.id,
        typeAction: TypeAction.CREATION,
        typeCible: 'COMPTE',
        idCible: compte.id,
        detail: `Inscription ${dto.nature} en attente d'attribution des droits`,
      });
    }

    return this.ouvrirSession(compte, appareil);
  }

  // CU01 : vérifie l'identifiant et le mot de passe, avec blocage temporaire après 5 échecs (BF-S16)
  async connecter(dto: ConnexionDto, appareil?: string): Promise<ReponseConnexion> {
    let compte = await this.prisma.compte.findUnique({
      where: { identifiant: dto.identifiant },
      include: INCLURE_DROITS,
    });

    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      await bcrypt.compare(dto.motDePasse, HASH_FACTICE);
      throw new UnauthorizedException(MESSAGE_IDENTIFIANTS_INCORRECTS);
    }

    if (compte.statut === StatutCompte.BLOQUE) {
      const motif = compte.motifBlocage ? ` Motif : ${compte.motifBlocage}` : '';
      throw new ForbiddenException(`Ce compte a été bloqué par un administrateur.${motif}`);
    }

    if (compte.statut === StatutCompte.BLOQUE_TEMPORAIREMENT) {
      if (compte.bloqueJusquA && compte.bloqueJusquA > new Date()) {
        throw this.erreurBlocageTemporaire(compte.bloqueJusquA);
      }
      compte = await this.leverBlocageTemporaire(compte);
    }

    const motDePasseCorrect = await bcrypt.compare(dto.motDePasse, compte.motDePasseHache);
    if (!motDePasseCorrect) {
      await this.enregistrerEchecConnexion(compte.id);
    }

    compte = await this.prisma.compte.update({
      where: { id: compte.id },
      data: { nbEchecsConnexion: 0, derniereConnexion: new Date() },
      include: INCLURE_DROITS,
    });

    if (compte.nature === NatureCompte.ADMINISTRATEUR) {
      await this.journal.journaliser({
        auteurId: compte.id,
        typeAction: TypeAction.CONNEXION_ADMIN,
        typeCible: 'COMPTE',
        idCible: compte.id,
      });
    }

    return this.ouvrirSession(compte, appareil);
  }

  // Délivre un nouveau jeton d'accès à partir du jeton de rafraîchissement, qui est remplacé
  async rafraichir(jetonRafraichissement: string): Promise<ReponseConnexion> {
    const session = await this.sessions.trouverSessionValide(jetonRafraichissement);
    if (!session) {
      throw new UnauthorizedException('Session expirée ou fermée, veuillez vous reconnecter');
    }

    if (!STATUTS_SESSION_AUTORISES.includes(session.compte.statut)) {
      await this.sessions.revoquerSession(session.id);
      throw new UnauthorizedException("Ce compte n'est plus autorisé à se connecter");
    }

    const nouveauJeton = await this.sessions.renouvelerJeton(session.id, jetonRafraichissement);
    if (!nouveauJeton) {
      throw new UnauthorizedException('Session expirée ou fermée, veuillez vous reconnecter');
    }

    return this.construireReponse(session.compte, session.id, nouveauJeton);
  }

  // Ferme la session de l'appareil qui fait la demande
  async deconnecter(compte: CompteAuthentifie): Promise<void> {
    await this.sessions.revoquerSession(compte.sessionId);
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
      throw new BadRequestException(MESSAGE_CODE_INVALIDE);
    }

    if (!(await bcrypt.compare(dto.code, demande.codeHache))) {
      await this.prisma.reinitialisationMotDePasse.update({
        where: { id: demande.id },
        data: { nbTentatives: { increment: 1 } },
      });
      throw new BadRequestException(MESSAGE_CODE_INVALIDE);
    }

    const motDePasseHache = await bcrypt.hash(dto.nouveauMotDePasse, TOURS_BCRYPT);
    await this.prisma.$transaction(async (transaction) => {
      // Condition sur dateUtilisation : un même code ne peut pas servir deux fois en parallèle
      const utilisation = await transaction.reinitialisationMotDePasse.updateMany({
        where: { id: demande.id, dateUtilisation: null },
        data: { dateUtilisation: new Date() },
      });
      if (utilisation.count !== 1) {
        throw new BadRequestException(MESSAGE_CODE_INVALIDE);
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
          idCible: compte.id,
          detail: 'Réinitialisation du mot de passe',
        },
        transaction,
      );
    });

    return { message: 'Mot de passe réinitialisé. Veuillez vous reconnecter.' };
  }

  // Compte un échec de connexion et bloque temporairement le compte au 5e échec consécutif
  private async enregistrerEchecConnexion(compteId: string): Promise<never> {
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
          idCible: compteId,
          detail: `Blocage temporaire après ${MAX_ECHECS_CONNEXION} échecs de connexion`,
        });
      }
      throw this.erreurBlocageTemporaire(bloqueJusquA);
    }

    throw new UnauthorizedException(MESSAGE_IDENTIFIANTS_INCORRECTS);
  }

  // Remet un compte dont le blocage temporaire a expiré dans son statut normal
  private async leverBlocageTemporaire(compte: CompteAvecDroits): Promise<CompteAvecDroits> {
    return this.prisma.compte.update({
      where: { id: compte.id },
      data: { statut: this.statutApresBlocage(compte), bloqueJusquA: null, nbEchecsConnexion: 0 },
      include: INCLURE_DROITS,
    });
  }

  // Statut à rétablir après un blocage temporaire : une organisation sans droits reste en attente
  private statutApresBlocage(compte: CompteAvecDroits): StatutCompte {
    const estOrganisation =
      compte.nature === NatureCompte.INSTITUTION || compte.nature === NatureCompte.ENTREPRISE;
    return estOrganisation && compte.droits.length === 0 ? StatutCompte.EN_ATTENTE_DROITS : StatutCompte.ACTIF;
  }

  // Limite le nombre de codes demandés par heure, pour freiner les essais au hasard
  private async peutDemanderUnCode(compteId: string): Promise<boolean> {
    const codesRecents = await this.prisma.reinitialisationMotDePasse.count({
      where: { compteId, dateCreation: { gt: new Date(Date.now() - 60 * 60 * 1000) } },
    });
    return codesRecents < MAX_CODES_PAR_HEURE;
  }

  // Ouvre une session et construit la réponse de connexion
  private async ouvrirSession(compte: CompteAvecDroits, appareil?: string): Promise<ReponseConnexion> {
    const { sessionId, jeton } = await this.sessions.creerSession(compte.id, appareil);
    return this.construireReponse(compte, sessionId, jeton);
  }

  // Signe le jeton d'accès et assemble la réponse renvoyée au client
  private async construireReponse(
    compte: CompteAvecDroits,
    sessionId: string,
    jetonRafraichissement: string,
  ): Promise<ReponseConnexion> {
    const compteFormate = this.formaterCompte(compte);
    const contenu: ContenuJeton = {
      sub: compte.id,
      sid: sessionId,
      nature: compte.nature,
      droits: compteFormate.droits,
      langue: compte.langue,
    };
    const jetonAcces = await this.jwt.signAsync(contenu);
    const { iat, exp } = this.jwt.decode(jetonAcces) as { iat: number; exp: number };

    return {
      jetonAcces,
      typeJeton: 'Bearer',
      expireDans: exp - iat,
      jetonRafraichissement,
      compte: compteFormate,
    };
  }

  // Informations du compte renvoyées au client (jamais le mot de passe haché)
  private formaterCompte(compte: CompteAvecDroits): CompteFormate {
    return {
      id: compte.id,
      identifiant: compte.identifiant,
      nom: compte.nom,
      contact: compte.contact,
      nature: compte.nature,
      langue: compte.langue,
      statut: compte.statut,
      droits: compte.droits.map((lien) => lien.droit.code),
    };
  }

  // Erreur 423 renvoyée tant que le compte est bloqué temporairement
  private erreurBlocageTemporaire(bloqueJusquA: Date): HttpException {
    return new HttpException(
      {
        message: `Trop d'échecs de connexion. Compte bloqué jusqu'à ${bloqueJusquA.toISOString()}`,
        error: 'Locked',
      },
      CODE_HTTP_VERROUILLE,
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
