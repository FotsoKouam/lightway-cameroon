import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Langue } from '../models/compte';
import { Identifiants } from '../models/identifiants';
import { AuthService } from '../services/auth-service';
import { verifierIdentifiants } from '../utils/validation';

@Injectable({ providedIn: 'root' })
export class ConnexionViewmodel {
  private authService = inject(AuthService);
  private router = inject(Router);

  erreur = signal('');
  langue = signal<Langue>('Français');

  changerLangue(langue: Langue) {
    this.langue.set(langue);
  }

  seConnecter(donnees: Identifiants) {
    const probleme = verifierIdentifiants(donnees.identifiant, donnees.motDePasse);
    if (probleme !== '') {
      this.erreur.set(probleme);
      return;
    }
    this.authService.seConnecter(donnees).subscribe((reussi: boolean) => {
      if (reussi) {
        this.erreur.set('');
        this.router.navigate(['/dashboard']);
      } else {
        this.erreur.set('Identifiant ou mot de passe incorrect.');
      }
    });
  }
}