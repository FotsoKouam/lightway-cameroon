import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { CompteResume, DemandeAction, FiltreComptes } from '../models/compte-resume';
import { OperationJournal } from '../models/operation-journal';
import { StatistiquesComptes } from '../models/statistiques';
import { ComptesService } from '../services/comptes-service';
import { filtrerComptes } from '../utils/comptes';

@Injectable({ providedIn: 'root' })
export class DashboardViewmodel {
  private comptesService = inject(ComptesService);
  private router = inject(Router);
  private parPage = 5;

  statistiques = signal<StatistiquesComptes | null>(null);
  comptes = signal<CompteResume[]>([]);
  journal = signal<OperationJournal[]>([]);
  recherche = signal('');
  filtre = signal<FiltreComptes>('tous');
  page = signal(1);
  message = signal('');

  comptesFiltres = computed(() => filtrerComptes(this.comptes(), this.recherche(), this.filtre()));
  nbEnAttente = computed(() => this.comptes().filter((compte) => compte.statut === 'En attente de droits').length);
  nbBloques = computed(() => this.comptes().filter((compte) => compte.statut === 'Bloqué').length);
  totalPages = computed(() => Math.max(1, Math.ceil(this.comptesFiltres().length / this.parPage)));

  pages = computed(() => {
    const numeros: number[] = [];
    for (let numero = 1; numero <= this.totalPages(); numero++) {
      numeros.push(numero);
    }
    return numeros;
  });

  comptesPage = computed(() => {
    const debut = (this.page() - 1) * this.parPage;
    return this.comptesFiltres().slice(debut, debut + this.parPage);
  });

  intervalle = computed(() => {
    const total = this.comptesFiltres().length;
    if (total === 0) {
      return '0 compte';
    }
    const debut = (this.page() - 1) * this.parPage + 1;
    const fin = Math.min(this.page() * this.parPage, total);
    return debut + '-' + fin + ' sur ' + total;
  });

  constructor() {
    this.charger();
  }

  charger() {
    this.comptesService.lireStatistiques().subscribe((resultat: StatistiquesComptes) => {
      this.statistiques.set(resultat);
    });
    this.comptesService.lireComptes().subscribe((resultat: CompteResume[]) => {
      this.comptes.set(resultat);
      if (this.page() > this.totalPages()) {
        this.page.set(1);
      }
    });
    this.comptesService.lireJournal().subscribe((resultat: OperationJournal[]) => {
      this.journal.set(resultat);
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

  pagePrecedente() {
    if (this.page() > 1) {
      this.page.set(this.page() - 1);
    }
  }

  pageSuivante() {
    if (this.page() < this.totalPages()) {
      this.page.set(this.page() + 1);
    }
  }

  allerPage(numero: number) {
    this.page.set(numero);
  }

  executer(demande: DemandeAction) {
    const identifiant = demande.compte.identifiant;
    this.message.set('');
    if (demande.type === 'bloquer') {
      this.comptesService.bloquer(identifiant).subscribe(() => this.charger());
    }
    if (demande.type === 'debloquer') {
      this.comptesService.debloquer(identifiant).subscribe(() => this.charger());
    }
    if (demande.type === 'attribuer') {
      this.comptesService.attribuerDroits(identifiant).subscribe(() => this.charger());
    }
    if (demande.type === 'detail') {
      this.router.navigate(['/comptes', demande.compte.identifiant]);
    }
  }

  creerAdministrateur() {
    this.router.navigate(['/comptes/creer-admin']);
  }

  consulterJournal() {
    this.message.set('Journal disponible dans le dashboard.');
  }
}
