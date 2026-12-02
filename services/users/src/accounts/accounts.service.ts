import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, StatutCompte, TypeAction } from '@prisma/client';
import { SessionService } from '../auth/session.service';
import { CompteApi, formaterCompte } from '../common/compte.formateur';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { hacherMotDePasse, verifierMotDePasse } from '../common/mot-de-passe';
import { CompteAuthentifie, INCLURE_COMPTE } from '../common/types/compte.types';
import { JournalService } from '../journal/journal.service';
import { PrismaService } from '../prisma/prisma.service';
import { PasswordChangeDto } from './dto/password-change.dto';
import { ProfileUpdateDto } from './dto/profile-update.dto';
import { CHAMPS_ENTREPRISE, CHAMPS_INSTITUTION, verifierChampsPourNature } from './profil.regles';

// Gère le compte de la personne connectée : lecture, modification, mot de passe (opérations getMe, updateMe, changePassword)
@Injectable()
export class AccountsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sessions: SessionService,
    private readonly journal: JournalService,
  ) {}

  // GET /accounts/me
  async obtenirMonCompte(compteId: number): Promise<CompteApi> {
    const compte = await this.prisma.compte.findUnique({ where: { id: compteId }, include: INCLURE_COMPTE });
    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      throw new ErreurApi(HttpStatus.UNAUTHORIZED, CodeErreur.UNAUTHENTICATED, 'Authentification requise.');
    }
    return formaterCompte(compte);
  }

  // PATCH /accounts/me : la modification de son propre profil n'est pas une opération sensible (pas de journal)
  modifierMonProfil(compteId: number, dto: ProfileUpdateDto): Promise<CompteApi> {
    return this.mettreAJourProfil(compteId, dto);
  }

  // Met à jour le nom, le contact, la langue et les champs propres à la nature du compte.
  // Partagé avec l'administration (PATCH /admin/accounts/{idCompte}), qui passe son client de
  // transaction pour écrire la modification et le journal ensemble.
  async mettreAJourProfil(
    compteId: number,
    dto: ProfileUpdateDto,
    client: Prisma.TransactionClient = this.prisma,
  ): Promise<CompteApi> {
    const compte = await client.compte.findUnique({ where: { id: compteId }, include: INCLURE_COMPTE });
    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, 'Compte introuvable.');
    }
    verifierChampsPourNature(compte.nature, dto);

    const donneesInstitution = this.extraire(dto, CHAMPS_INSTITUTION);
    const donneesEntreprise = this.extraire(dto, CHAMPS_ENTREPRISE);
    const donnees: Prisma.CompteUpdateInput = {
      ...(dto.nom !== undefined ? { nom: dto.nom } : {}),
      ...(dto.contact !== undefined ? { contact: dto.contact } : {}),
      ...(dto.langue !== undefined ? { langue: dto.langue } : {}),
      ...(Object.keys(donneesInstitution).length > 0 ? { institution: { update: donneesInstitution } } : {}),
      ...(Object.keys(donneesEntreprise).length > 0 ? { entreprise: { update: donneesEntreprise } } : {}),
    };

    // Corps vide : rien à écrire, on renvoie le compte tel quel
    if (Object.keys(donnees).length === 0) {
      return formaterCompte(compte);
    }

    const misAJour = await client.compte.update({ where: { id: compteId }, data: donnees, include: INCLURE_COMPTE });
    return formaterCompte(misAJour);
  }

  // PATCH /accounts/me/password : vérifie l'ancien mot de passe puis révoque tous les jetons de rafraîchissement
  async changerMotDePasse(moi: CompteAuthentifie, dto: PasswordChangeDto): Promise<void> {
    const compte = await this.prisma.compte.findUnique({ where: { id: moi.id } });
    if (!compte || compte.statut === StatutCompte.SUPPRIME) {
      throw new ErreurApi(HttpStatus.UNAUTHORIZED, CodeErreur.UNAUTHENTICATED, 'Authentification requise.');
    }

    if (!(await verifierMotDePasse(dto.motDePasseActuel, compte.motDePasseHache))) {
      throw new ErreurApi(
        HttpStatus.BAD_REQUEST,
        CodeErreur.INVALID_CURRENT_PASSWORD,
        'Le mot de passe actuel est incorrect.',
      );
    }
    if (dto.nouveauMotDePasse === dto.motDePasseActuel) {
      throw new ErreurApi(HttpStatus.BAD_REQUEST, CodeErreur.VALIDATION_ERROR, 'Des champs sont invalides.', {
        details: [{ champ: 'nouveauMotDePasse', message: "Le nouveau mot de passe doit être différent de l'actuel" }],
      });
    }

    const motDePasseHache = await hacherMotDePasse(dto.nouveauMotDePasse);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.compte.update({ where: { id: compte.id }, data: { motDePasseHache } });
      // Contrat : les jetons de rafraîchissement existants sont tous révoqués, y compris celui de cet appareil
      await this.sessions.revoquerToutesLesSessions(compte.id, undefined, transaction);
      await this.journal.journaliser(
        {
          auteurId: compte.id,
          typeAction: TypeAction.MODIFICATION,
          typeCible: 'COMPTE',
          idCible: String(compte.id),
          detail: 'Changement du mot de passe',
        },
        transaction,
      );
    });
  }

  // Ne garde que les champs fournis parmi une liste de champs
  private extraire<C extends keyof ProfileUpdateDto>(dto: ProfileUpdateDto, champs: readonly C[]): Partial<Record<C, string>> {
    const resultat: Partial<Record<C, string>> = {};
    for (const champ of champs) {
      if (dto[champ] !== undefined) {
        resultat[champ] = dto[champ] as string;
      }
    }
    return resultat;
  }
}
