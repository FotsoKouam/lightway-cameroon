import { HttpStatus, Injectable } from '@nestjs/common';
import { NatureCompte, Prisma, StatutCompte, TypeAction } from '@prisma/client';
import { AccountsService } from '../accounts/accounts.service';
import { ProfileUpdateDto } from '../accounts/dto/profile-update.dto';
import { champsRenseignes, verifierChampsPourNature } from '../accounts/profil.regles';
import { SessionService } from '../auth/session.service';
import { CompteApi, formaterCompte } from '../common/compte.formateur';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { hacherMotDePasse } from '../common/mot-de-passe';
import { CompteAuthentifie, INCLURE_COMPTE } from '../common/types/compte.types';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { droitsInadaptes } from './droits-contrat';
import { AdminAccountCreateDto } from './dto/admin-account-create.dto';
import { AdminPasswordResetDto } from './dto/admin-password-reset.dto';
import { ListAccountsQueryDto } from './dto/list-accounts-query.dto';

const PAGE_PAR_DEFAUT = 1;
const TAILLE_PAGE_PAR_DEFAUT = 20;

// Schéma ComptePage du contrat
export interface ComptePageApi {
  items: CompteApi[];
  page: number;
  pageSize: number;
  total: number;
}

// Gestion des comptes par un administrateur : listAccounts, getAccount, createAccount, updateAccount, resetAccountPassword.
// Les comptes SUPPRIME (anonymisés) n'existent plus pour l'API : absents des listes, 404 en lecture.
@Injectable()
export class AdminAccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: AccountsService,
    private readonly sessions: SessionService,
    private readonly journal: JournalService,
  ) {}

  // GET /admin/accounts : liste paginée, filtrable par nature, statut et texte (identifiant ou nom)
  async lister(requete: ListAccountsQueryDto): Promise<ComptePageApi> {
    const page = requete.page ?? PAGE_PAR_DEFAUT;
    const pageSize = requete.pageSize ?? TAILLE_PAGE_PAR_DEFAUT;
    const texte = requete.q?.trim();

    const where: Prisma.CompteWhereInput = {
      statut: requete.statut ?? { not: StatutCompte.SUPPRIME },
      ...(requete.nature ? { nature: requete.nature } : {}),
      ...(texte
        ? {
            OR: [
              { identifiant: { contains: texte, mode: 'insensitive' } },
              { nom: { contains: texte, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [total, comptes] = await this.prisma.$transaction([
      this.prisma.compte.count({ where }),
      this.prisma.compte.findMany({
        where,
        include: INCLURE_COMPTE,
        orderBy: [{ dateCreation: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    return { items: comptes.map(formaterCompte), page, pageSize, total };
  }

  // GET /admin/accounts/{idCompte}
  async obtenir(idCompte: number): Promise<CompteApi> {
    const compte = await this.prisma.compte.findUnique({ where: { id: idCompte }, include: INCLURE_COMPTE });
    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      throw this.compteIntrouvable();
    }
    return formaterCompte(compte);
  }

  // POST /admin/accounts : crée un compte de n'importe quelle nature (seul moyen de créer un administrateur).
  // Le compte, ses droits et l'entrée de journal CREATION sont écrits dans la même transaction.
  async creer(dto: AdminAccountCreateDto, auteur: CompteAuthentifie): Promise<CompteApi> {
    verifierChampsPourNature(dto.nature, dto);
    const codesDroits = dto.codesDroits ?? [];
    const detailsDroits = droitsInadaptes(dto.nature, codesDroits);
    if (detailsDroits.length > 0) {
      throw this.erreurValidation(detailsDroits);
    }

    const motDePasseHache = await hacherMotDePasse(dto.motDePasse);

    try {
      const compte = await this.prisma.$transaction(async (transaction) => {
        const droits = codesDroits.length > 0 ? await transaction.droitAcces.findMany({ where: { code: { in: codesDroits } } }) : [];
        const inconnus = codesDroits.filter((code) => !droits.some((droit) => droit.code === code));
        if (inconnus.length > 0) {
          throw this.erreurValidation(inconnus.map((code) => ({ champ: 'codesDroits', message: `Droit inconnu : ${code}` })));
        }

        const cree = await transaction.compte.create({
          data: {
            identifiant: dto.identifiant,
            motDePasseHache,
            nom: dto.nom,
            contact: dto.contact,
            nature: dto.nature,
            langue: dto.langue,
            statut: this.statutInitial(dto.nature, droits.length),
            institution:
              dto.nature === NatureCompte.INSTITUTION
                ? { create: { nomInstitution: dto.nomInstitution, typeInstitution: dto.typeInstitution } }
                : undefined,
            entreprise:
              dto.nature === NatureCompte.ENTREPRISE
                ? { create: { raisonSociale: dto.raisonSociale, secteurActivite: dto.secteurActivite } }
                : undefined,
            droits: { create: droits.map((droit) => ({ droitId: droit.id, attribueParId: auteur.id })) },
          },
          include: INCLURE_COMPTE,
        });

        await this.journal.journaliser(
          {
            auteurId: auteur.id,
            typeAction: TypeAction.CREATION,
            typeCible: 'COMPTE',
            idCible: String(cree.id),
            detail: `Création d'un compte ${dto.nature}${codesDroits.length > 0 ? ` avec les droits ${codesDroits.join(', ')}` : ''}`,
          },
          transaction,
        );
        return cree;
      });
      return formaterCompte(compte);
    } catch (erreur) {
      if (erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002') {
        throw new ErreurApi(HttpStatus.CONFLICT, CodeErreur.CONFLICT, 'Cet identifiant est déjà utilisé.');
      }
      throw erreur;
    }
  }

  // PATCH /admin/accounts/{idCompte} : mêmes champs que le profil ; journal MODIFICATION (noms des champs, jamais les valeurs)
  async modifier(idCompte: number, dto: ProfileUpdateDto, auteur: CompteAuthentifie): Promise<CompteApi> {
    return this.prisma.$transaction(async (transaction) => {
      const compte = await this.accounts.mettreAJourProfil(idCompte, dto, transaction);
      const champs = champsRenseignes(dto);
      if (champs.length > 0) {
        await this.journal.journaliser(
          {
            auteurId: auteur.id,
            typeAction: TypeAction.MODIFICATION,
            typeCible: 'COMPTE',
            idCible: String(idCompte),
            detail: `Champs modifiés : ${champs.join(', ')}`,
          },
          transaction,
        );
      }
      return compte;
    });
  }

  // PUT /admin/accounts/{idCompte}/password : le nouveau mot de passe est communiqué à la personne hors du service.
  // Révoque les sessions du compte et remet à zéro le compteur d'échecs ; le mot de passe n'apparaît jamais dans le journal.
  async reinitialiserMotDePasse(idCompte: number, dto: AdminPasswordResetDto, auteur: CompteAuthentifie): Promise<void> {
    const compte = await this.prisma.compte.findUnique({ where: { id: idCompte }, select: { id: true, statut: true } });
    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      throw this.compteIntrouvable();
    }

    const motDePasseHache = await hacherMotDePasse(dto.nouveauMotDePasse);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.compte.update({ where: { id: idCompte }, data: { motDePasseHache, nbEchecsConnexion: 0 } });
      await this.sessions.revoquerToutesLesSessions(idCompte, undefined, transaction);
      await this.journal.journaliser(
        {
          auteurId: auteur.id,
          typeAction: TypeAction.MODIFICATION,
          typeCible: 'COMPTE',
          idCible: String(idCompte),
          detail: 'Réinitialisation du mot de passe par un administrateur',
        },
        transaction,
      );
    });
  }

  // ACTIF sauf pour une institution ou une entreprise sans droit, qui attend l'attribution de ses droits
  private statutInitial(nature: NatureCompte, nombreDroits: number): StatutCompte {
    const estOrganisation = nature === NatureCompte.INSTITUTION || nature === NatureCompte.ENTREPRISE;
    return estOrganisation && nombreDroits === 0 ? StatutCompte.EN_ATTENTE_DROITS : StatutCompte.ACTIF;
  }

  private compteIntrouvable(): ErreurApi {
    return new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Compte introuvable.');
  }

  private erreurValidation(details: { champ: string; message: string }[]): ErreurApi {
    return new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, 'Des champs sont invalides.', { details });
  }
}
