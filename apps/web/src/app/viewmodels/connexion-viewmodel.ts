import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Identifiants } from '../models/identifiants';
import { AuthService } from '../services/auth-service';
import { codeErreur, messageErreur } from '../utils/erreurs';
import { verifierIdentifiants } from '../utils/validation';

@Injectable({ providedIn: 'root' })
export class ConnexionViewmodel {
  private authService = inject(AuthService);
  private router = inject(Router);

  erreur = signal('');
  chargement = signal(false);

  reinitialiser() {
    this.erreur.set('');
    this.chargement.set(false);
  }

  seConnecter(donnees: Identifiants) {
    const probleme = verifierIdentifiants(donnees.identifiant, donnees.motDePasse);
    if (probleme !== '') {
      this.erreur.set(probleme);
      return;
    }
    this.erreur.set('');
    this.chargement.set(true);
    this.authService.seConnecter(donnees).subscribe({
      next: (reponse) => {
        this.chargement.set(false);
        if (reponse.compte.nature !== 'ADMINISTRATEUR') {
          this.erreur.set(
            'Cette plateforme est réservée aux administrateurs. Utilisez l’application mobile LightWay pour votre compte.',
          );
          return;
        }
        this.router.navigate(['/dashboard']);
      },
      error: (erreur: unknown) => {
        this.chargement.set(false);
        this.erreur.set(
          codeErreur(erreur) === 'INVALID_CREDENTIALS'
            ? 'Identifiant ou mot de passe incorrect.'
            : messageErreur(erreur, 'Connexion impossible. Réessayez.'),
        );
      },
    });
  }
}
