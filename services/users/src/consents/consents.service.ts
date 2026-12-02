import { HttpStatus, Injectable } from '@nestjs/common';
import { Consentement, ObjetConsentement, Prisma, StatutCompte, StatutConsentement } from '@prisma/client';
import { CodeErreur, DetailErreur, ErreurApi } from '../common/erreurs';
import { PrismaService } from '../prisma/prisma.service';
import { ConsentementUpdateDto } from './dto/consentement-update.dto';

// Schéma Consentement du contrat
export interface ConsentementApi {
  objet: ObjetConsentement;
  statut: StatutConsentement;
  dateOctroi: string | null;
  dateRetrait: string | null;
  entrepriseId: number | null;
}

const OBJETS: ObjetConsentement[] = Object.values(ObjetConsentement);

// Consentements de la personne connectée (CU05) : opérations listMyConsents et setMyConsent.
// En base, un nouvel octroi crée une ligne et un retrait la clôture (historique conservé) ;
// le contrat, lui, présente une seule entrée par objet : l'état actuel.
@Injectable()
export class ConsentsService {
  constructor(private readonly prisma: PrismaService) {}

  // GET /accounts/me/consents : une entrée par objet, même jamais accordé
  async lister(compteId: number): Promise<{ items: ConsentementApi[] }> {
    const lignes = await this.prisma.consentement.findMany({
      where: { compteId },
      orderBy: [{ dateOctroi: 'desc' }, { id: 'desc' }],
    });
    return { items: OBJETS.map((objet) => this.versApi(objet, lignes.filter((ligne) => ligne.objet === objet))) };
  }

  // État actuel d'un seul objet (aussi utilisé plus tard par la route interne checkConsentInternal)
  async obtenir(compteId: number, objet: ObjetConsentement): Promise<ConsentementApi> {
    const lignes = await this.prisma.consentement.findMany({
      where: { compteId, objet },
      orderBy: [{ dateOctroi: 'desc' }, { id: 'desc' }],
    });
    return this.versApi(objet, lignes);
  }

  // PUT /accounts/me/consents/{objet} : accorde ou retire, à tout moment et de façon idempotente
  definir(compteId: number, objet: ObjetConsentement, dto: ConsentementUpdateDto): Promise<ConsentementApi> {
    return dto.statut === StatutConsentement.ACCORDE
      ? this.accorder(compteId, objet, dto.entrepriseId)
      : this.retirer(compteId, objet);
  }

  private async accorder(compteId: number, objet: ObjetConsentement, entrepriseId?: number): Promise<ConsentementApi> {
    await this.verifierBeneficiaire(objet, entrepriseId);
    const beneficiaire = entrepriseId ?? null;

    try {
      await this.prisma.$transaction(async (transaction) => {
        const accordes = await transaction.consentement.findMany({ where: { compteId, objet, statut: StatutConsentement.ACCORDE } });
        const dejaAccorde = accordes.find((ligne) => ligne.entrepriseBeneficiaireId === beneficiaire);

        // Un seul bénéficiaire à la fois pour un objet : accorder à une autre entreprise remplace l'ancien octroi
        const aClore = accordes.filter((ligne) => ligne !== dejaAccorde).map((ligne) => ligne.id);
        if (aClore.length > 0) {
          await transaction.consentement.updateMany({
            where: { id: { in: aClore } },
            data: { statut: StatutConsentement.RETIRE, dateRetrait: new Date() },
          });
        }
        if (!dejaAccorde) {
          await transaction.consentement.create({ data: { compteId, objet, entrepriseBeneficiaireId: beneficiaire } });
        }
      });
    } catch (erreur) {
      // Deux requêtes simultanées : le trigger de la base refuse le doublon, l'octroi existe donc déjà
      if (!(erreur instanceof Prisma.PrismaClientKnownRequestError && erreur.code === 'P2002')) {
        throw erreur;
      }
    }
    return this.obtenir(compteId, objet);
  }

  private async retirer(compteId: number, objet: ObjetConsentement): Promise<ConsentementApi> {
    await this.prisma.consentement.updateMany({
      where: { compteId, objet, statut: StatutConsentement.ACCORDE },
      data: { statut: StatutConsentement.RETIRE, dateRetrait: new Date() },
    });
    return this.obtenir(compteId, objet);
  }

  // entrepriseId est obligatoire pour PARTAGE_SCORE (et doit désigner une entreprise existante), interdit pour les autres objets
  private async verifierBeneficiaire(objet: ObjetConsentement, entrepriseId?: number): Promise<void> {
    const erreurs: DetailErreur[] = [];

    if (objet !== ObjetConsentement.PARTAGE_SCORE) {
      if (entrepriseId !== undefined) {
        erreurs.push({ champ: 'entrepriseId', message: `Ce champ ne s'applique pas au consentement ${objet}` });
      }
    } else if (entrepriseId === undefined) {
      erreurs.push({ champ: 'entrepriseId', message: "L'entreprise bénéficiaire est obligatoire pour accorder PARTAGE_SCORE" });
    } else {
      const entreprise = await this.prisma.entreprise.findUnique({
        where: { compteId: entrepriseId },
        select: { compte: { select: { statut: true } } },
      });
      if (!entreprise || entreprise.compte.statut === StatutCompte.SUPPRIME) {
        erreurs.push({ champ: 'entrepriseId', message: 'Aucune entreprise ne correspond à cet identifiant' });
      }
    }

    if (erreurs.length > 0) {
      throw new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, 'Des champs sont invalides.', {
        details: erreurs,
      });
    }
  }

  // Choisit la ligne qui représente l'état actuel (de la plus récente à la plus ancienne) :
  // l'octroi en cours s'il existe, sinon le dernier retrait, sinon « jamais accordé »
  private versApi(objet: ObjetConsentement, lignes: Consentement[]): ConsentementApi {
    const ligne = lignes.find((l) => l.statut === StatutConsentement.ACCORDE) ?? lignes[0];
    if (!ligne) {
      return { objet, statut: StatutConsentement.RETIRE, dateOctroi: null, dateRetrait: null, entrepriseId: null };
    }
    return {
      objet,
      statut: ligne.statut,
      dateOctroi: ligne.dateOctroi.toISOString(),
      dateRetrait: ligne.dateRetrait ? ligne.dateRetrait.toISOString() : null,
      entrepriseId: ligne.entrepriseBeneficiaireId,
    };
  }
}
