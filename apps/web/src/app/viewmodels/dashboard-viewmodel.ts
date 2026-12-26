import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CompteResume, DemandeAction, FiltreComptes } from '../models/compte-resume';
import { OperationJournal } from '../models/operation-journal';
import { StatistiquesComptes } from '../models/statistiques';
import { ComptesService } from '../services/comptes-service';
import { NotificationsService } from '../services/notifications-service';
import { estBloque, filtrerComptes } from '../utils/comptes';
import { messageErreur } from '../utils/erreurs';

const PAR_PAGE = 8;

@Injectable({ providedIn: 'root' })
export class DashboardViewmodel {
  private comptesService = inject(ComptesService);
  private notifications = inject(NotificationsService);
  private router = inject(Router);

  statistiques = signal<StatistiquesComptes | null>(null);
  comptes = signal<CompteResume[]>([]);
  journal = signal<OperationJournal[]>([]);
  chargement = signal(true);
  erreur = signal('');
  recherche = signal('');
  filtre = signal<FiltreComptes>('tous');
  page = signal(1);

  // Action en attente de confirmation dans la boîte de dialogue
  confirmation = signal<DemandeAction | null>(null);
  actionEnCours = signal(false);

  comptesFiltres = computed(() => filtrerComptes(this.comptes(), this.recherche(), this.filtre()));
  nbEnAttente = computed(() => this.comptes().filter((compte) => compte.statut === 'En attente').length);
  nbBloques = computed(() => this.comptes().filter((compte) => estBloque(compte.statut)).length);
  totalPages = computed(() => Math.max(1, Math.ceil(this.comptesFiltres().length / PAR_PAGE)));
  pages = computed(() => Array.from({ length: this.totalPages() }, (_, i) => i + 1));

  comptesPage = computed(() => {
    const debut = (this.page() - 1) * PAR_PAGE;
    return this.comptesFiltres().slice(debut, debut + PAR_PAGE);
  });

  intervalle = computed(() => {
    const total = this.comptesFiltres().length;
    if (total === 0) {
      return 'Aucun compte';
    }
    const debut = (this.page() - 1) * PAR_PAGE + 1;
    const fin = Math.min(this.page() * PAR_PAGE, total);
    return `${debut}–${fin} sur ${total} compte${total > 1 ? 's' : ''}`;
  });

  charger() {
    this.chargement.set(true);
    this.erreur.set('');
    forkJoin({
      statistiques: this.comptesService.lireStatistiques(),
      comptes: this.comptesService.lireComptes(),
      journal: this.comptesService.lireJournal(6),
    }).subscribe({
      next: ({ statistiques, comptes, journal }) => {
        this.statistiques.set(statistiques);
        this.comptes.set(comptes);
        this.journal.set(journal);
        this.chargement.set(false);
        if (this.page() > this.totalPages()) {
          this.page.set(1);
        }
      },
      error: (erreur: unknown) => {
        this.chargement.set(false);
        this.erreur.set(messageErreur(erreur, 'Impossible de charger les comptes.'));
      },
    });
  }

  changerRecherche(texte: string) {
    this.recherche.set(texte);
    this.page.set(1);
  }

  changerFiltre(filtre: FiltreComptes) {
    this.filtre.set(filtre);
    this.page.set(1);
  }

  allerPage(numero: number) {
    this.page.set(Math.min(Math.max(numero, 1), this.totalPages()));
  }

  demander(demande: DemandeAction) {
    if (demande.type === 'detail') {
      this.ouvrirCompte(demande.compte);
      return;
    }
    this.confirmation.set(demande);
  }

  ouvrirCompte(compte: CompteResume) {
    this.router.navigate(['/comptes', compte.identifiant]);
  }

  annulerConfirmation() {
    this.confirmation.set(null);
  }

  confirmer(motif: string) {
    const demande = this.confirmation();
    if (!demande) {
      return;
    }
    const { identifiant, nom } = demande.compte;
    const appel =
      demande.type === 'bloquer'
        ? this.comptesService.bloquer(identifiant, motif)
        : this.comptesService.activer(identifiant);

    this.actionEnCours.set(true);
    appel.subscribe({
      next: () => {
        this.actionEnCours.set(false);
        this.confirmation.set(null);
        const verbes = { bloquer: 'bloqué', debloquer: 'débloqué', valider: 'validé', detail: '' };
        this.notifications.succes(`Compte de ${nom} ${verbes[demande.type]}.`);
        this.charger();
      },
      error: (erreur: unknown) => {
        this.actionEnCours.set(false);
        this.confirmation.set(null);
        this.notifications.erreur(messageErreur(erreur, 'L’action n’a pas pu être effectuée.'));
      },
    });
  }

  creerAdministrateur() {
    this.router.navigate(['/comptes/creer-admin']);
  }

  consulterJournal() {
    this.router.navigate(['/journal']);
  }
}
