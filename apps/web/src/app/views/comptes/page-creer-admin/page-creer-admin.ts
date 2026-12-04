import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Bouton } from '../../../components/bouton/bouton';
import { ChampTexte } from '../../../components/champ-texte/champ-texte';
import { LienRetour } from '../../../components/lien-retour/lien-retour';
import { Message } from '../../../components/message/message';
import { ComptesService } from '../../../services/comptes-service';

@Component({
  selector: 'app-page-creer-admin',
  imports: [Bouton, ChampTexte, FormsModule, LienRetour, Message],
  templateUrl: './page-creer-admin.html',
  styleUrl: './page-creer-admin.scss',
})
export class PageCreerAdmin {
  private comptesService = inject(ComptesService);
  private router = inject(Router);

  nom = signal('');
  identifiant = signal('');
  motDePasse = signal('');
  contact = signal('');
  langue = signal<'FR' | 'EN'>('FR');
  erreur = signal('');
  succes = signal('');
  enCours = signal(false);

  retour() {
    this.router.navigate(['/dashboard']);
  }

  soumettre() {
    this.erreur.set('');
    this.succes.set('');

    if (!this.nom().trim() || !this.identifiant().trim() || !this.motDePasse() || !this.contact().trim()) {
      this.erreur.set('Tous les champs sont obligatoires.');
      return;
    }

    this.enCours.set(true);
    this.comptesService.creerAdministrateur({
      nom: this.nom().trim(),
      identifiant: this.identifiant().trim(),
      motDePasse: this.motDePasse(),
      contact: this.contact().trim(),
      langue: this.langue(),
    }).subscribe({
      next: () => {
        this.succes.set('Administrateur créé avec succès.');
        this.nom.set('');
        this.identifiant.set('');
        this.motDePasse.set('');
        this.contact.set('');
        this.enCours.set(false);
      },
      error: (err: { error?: { message?: string } }) => {
        this.erreur.set(err?.error?.message ?? 'Impossible de créer l\'administrateur.');
        this.enCours.set(false);
      },
    });
  }
}
