import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Compte, DonneesMotDePasse, DonneesProfil } from '../models/compte';
import { ErreursMotDePasse } from '../models/erreurs-mot-de-passe';
import { AuthService } from '../services/auth-service';
import { NotificationsService } from '../services/notifications-service';
import { ProfilService } from '../services/profil-service';
import { codeErreur, messageErreur } from '../utils/erreurs';
import { aDesErreurs, verifierMotDePasse, verifierProfil } from '../utils/validation';

const SANS_ERREUR: ErreursMotDePasse = { ancien: '', nouveau: '', confirmation: '' };

@Injectable({ providedIn: 'root' })
export class PageProfilViewmodel {
  private profilService = inject(ProfilService);
  private router = inject(Router);
  private authService = inject(AuthService);
  private notifications = inject(NotificationsService);

  compte = signal<Compte | null>(null);
  erreurChargement = signal('');
  erreurProfil = signal('');
  erreursMotDePasse = signal<ErreursMotDePasse>(SANS_ERREUR);
  enregistrement = signal(false);

  charger() {
    this.erreurChargement.set('');
    this.profilService.lireMonProfil().subscribe({
      next: (resultat) => this.compte.set(resultat),
      error: (erreur: unknown) => this.erreurChargement.set(messageErreur(erreur, 'Impossible de charger votre profil.')),
    });
  }

  ouvrirProfil() {
    this.router.navigate(['/profil']);
  }

  ouvrirModifier() {
    this.erreurProfil.set('');
    this.router.navigate(['/profil/modifier']);
  }

  ouvrirMotDePasse() {
    this.erreursMotDePasse.set(SANS_ERREUR);
    this.router.navigate(['/profil/mot-de-passe']);
  }

  validerProfil(donnees: DonneesProfil) {
    const probleme = verifierProfil(donnees.nom, donnees.telephone);
    if (probleme !== '') {
      this.erreurProfil.set(probleme);
      return;
    }
    this.enregistrement.set(true);
    this.profilService.modifierMonProfil(donnees).subscribe({
      next: (resultat) => {
        this.compte.set(resultat);
        this.erreurProfil.set('');
        this.enregistrement.set(false);
        this.notifications.succes('Profil mis à jour.');
        this.router.navigate(['/profil']);
      },
      error: (erreur: unknown) => {
        this.enregistrement.set(false);
        this.erreurProfil.set(messageErreur(erreur, 'Impossible d’enregistrer le profil.'));
      },
    });
  }

  validerMotDePasse(donnees: DonneesMotDePasse) {
    const erreurs = verifierMotDePasse(donnees.ancien, donnees.nouveau, donnees.confirmation);
    this.erreursMotDePasse.set(erreurs);
    if (aDesErreurs(erreurs)) {
      return;
    }
    this.enregistrement.set(true);
    this.profilService.changerMotDePasse(donnees.ancien, donnees.nouveau).subscribe({
      next: () => {
        this.enregistrement.set(false);
        this.notifications.succes('Mot de passe modifié.');
        this.router.navigate(['/profil']);
      },
      error: (erreur: unknown) => {
        this.enregistrement.set(false);
        const motDePasseFaux = codeErreur(erreur) === 'INVALID_CREDENTIALS';
        this.erreursMotDePasse.set({
          ...SANS_ERREUR,
          ...(motDePasseFaux
            ? { ancien: 'Mot de passe actuel incorrect.' }
            : { nouveau: messageErreur(erreur, 'Impossible de changer le mot de passe.') }),
        });
      },
    });
  }

  seDeconnecter() {
    this.authService.seDeconnecter();
    this.compte.set(null);
    this.router.navigate(['/connexion']);
  }
}
