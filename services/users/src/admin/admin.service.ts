import { HttpStatus, Injectable, NotFoundException } from '@nestjs/common';
import { NatureCompte, Prisma, StatutCompte, TypeAction } from '@prisma/client';
import { CompteApi, formaterCompte } from '../common/compte.formateur';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { INCLURE_COMPTE } from '../common/types/compte.types';
import { hacherMotDePasse } from '../common/mot-de-passe';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreerAdminDto } from './dto/creer-admin.dto';
import { FiltreComptesDto } from './dto/filtre-comptes.dto';
import { ModifierStatutDto } from './dto/modifier-statut.dto';

export interface PageComptes {
  comptes: CompteApi[];
  total: number;
  page: number;
  totalPages: number;
}

export interface StatistiquesAdmin {
  comptesActifs: number;
  nouveauxCetteSemaine: number;
  enAttenteDroits: number;
  comptesBloques: number;
  consentementPosition: number;
}

export interface EntreeJournalAdmin {
  id: number;
  dateHeure: string;
  typeAction: TypeAction;
  typeCible: string;
  idCible: string | null;
  detail: string | null;
  auteurNom: string | null;
  auteurIdentifiant: string | null;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly journal: JournalService,
  ) {}

  async listerComptes(filtres: FiltreComptesDto): Promise<PageComptes> {
    const page = filtres.page ?? 1;
    const limite = filtres.limite ?? 50;

    const where: Prisma.CompteWhereInput = {
      statut: { not: StatutCompte.SUPPRIME },
    };

    if (filtres.statut) {
      where.statut = filtres.statut;
    }

    if (filtres.nature) {
      where.nature = filtres.nature;
    }

    if (filtres.recherche) {
      const terme = filtres.recherche.trim();
      where.OR = [
        { nom: { contains: terme, mode: 'insensitive' } },
        { identifiant: { contains: terme, mode: 'insensitive' } },
        { contact: { contains: terme, mode: 'insensitive' } },
      ];
    }

    const [total, comptes] = await this.prisma.$transaction([
      this.prisma.compte.count({ where }),
      this.prisma.compte.findMany({
        where,
        include: INCLURE_COMPTE,
        orderBy: { dateCreation: 'desc' },
        skip: (page - 1) * limite,
        take: limite,
      }),
    ]);

    return {
      comptes: comptes.map(formaterCompte),
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limite)),
    };
  }

  async lireCompte(identifiant: string): Promise<CompteApi> {
    const compte = await this.prisma.compte.findUnique({
      where: { identifiant },
      include: INCLURE_COMPTE,
    });
    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      throw new NotFoundException('Compte introuvable.');
    }
    return formaterCompte(compte);
  }

  async modifierStatut(identifiant: string, dto: ModifierStatutDto, adminId: number): Promise<CompteApi> {
    const cible = await this.prisma.compte.findUnique({
      where: { identifiant },
      include: INCLURE_COMPTE,
    });
    if (!cible || cible.statut === StatutCompte.SUPPRIME) {
      throw new NotFoundException('Compte introuvable.');
    }

    const typeAction = dto.statut === StatutCompte.BLOQUE ? TypeAction.BLOCAGE : TypeAction.VALIDATION;

    const compte = await this.prisma.compte.update({
      where: { identifiant },
      data: {
        statut: dto.statut,
        motifBlocage: dto.statut === StatutCompte.BLOQUE ? (dto.motif ?? null) : null,
      },
      include: INCLURE_COMPTE,
    });

    await this.journal.journaliser({
      auteurId: adminId,
      typeAction,
      typeCible: 'COMPTE',
      idCible: String(cible.id),
      detail: dto.motif ?? null,
    });

    return formaterCompte(compte);
  }

  async lireStatistiques(): Promise<StatistiquesAdmin> {
    const semainePrecedente = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [actifs, nouveaux, enAttente, bloques, totalEligibles, avecConsentement] = await this.prisma.$transaction([
      this.prisma.compte.count({ where: { statut: StatutCompte.ACTIF } }),
      this.prisma.compte.count({ where: { dateCreation: { gte: semainePrecedente }, statut: { not: StatutCompte.SUPPRIME } } }),
      this.prisma.compte.count({ where: { statut: StatutCompte.EN_ATTENTE_DROITS } }),
      this.prisma.compte.count({
        where: { statut: { in: [StatutCompte.BLOQUE, StatutCompte.BLOQUE_TEMPORAIREMENT] } },
      }),
      this.prisma.compte.count({
        where: {
          statut: { not: StatutCompte.SUPPRIME },
          nature: { in: [NatureCompte.UTILISATEUR, NatureCompte.CONDUCTEUR] },
        },
      }),
      this.prisma.consentement.count({
        where: { objet: 'COLLECTE_POSITION', statut: 'ACCORDE' },
      }),
    ]);

    const consentementPosition = totalEligibles > 0 ? Math.round((avecConsentement / totalEligibles) * 100) : 0;

    return { comptesActifs: actifs, nouveauxCetteSemaine: nouveaux, enAttenteDroits: enAttente, comptesBloques: bloques, consentementPosition };
  }

  async creerAdministrateur(dto: CreerAdminDto, adminId: number): Promise<CompteApi> {
    try {
      const compte = await this.prisma.compte.create({
        data: {
          identifiant: dto.identifiant,
          motDePasseHache: await hacherMotDePasse(dto.motDePasse),
          nom: dto.nom,
          contact: dto.contact,
          nature: NatureCompte.ADMINISTRATEUR,
          langue: dto.langue,
          statut: StatutCompte.ACTIF,
        },
        include: INCLURE_COMPTE,
      });
      await this.journal.journaliser({
        auteurId: adminId,
        typeAction: TypeAction.CREATION,
        typeCible: 'COMPTE',
        idCible: String(compte.id),
        detail: `Création d'un compte administrateur : ${dto.identifiant}`,
      });
      return formaterCompte(compte);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ErreurApi(HttpStatus.CONFLICT, CodeErreur.CONFLICT, 'Cet identifiant est déjà utilisé.');
      }
      throw err;
    }
  }

  async lireJournal(limite = 20): Promise<EntreeJournalAdmin[]> {
    const entrees = await this.prisma.journalOperation.findMany({
      orderBy: { dateHeure: 'desc' },
      take: limite,
      include: { auteur: { select: { nom: true, identifiant: true } } },
    });

    return entrees.map((e) => ({
      id: e.id,
      dateHeure: e.dateHeure.toISOString(),
      typeAction: e.typeAction,
      typeCible: e.typeCible,
      idCible: e.idCible,
      detail: e.detail,
      auteurNom: e.auteur?.nom ?? null,
      auteurIdentifiant: e.auteur?.identifiant ?? null,
    }));
  }
}
