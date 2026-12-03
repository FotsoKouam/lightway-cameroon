import { Injectable, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Compte, DonneesMotDePasse, DonneesProfil } from '../models/compte';
import { ErreursMotDePasse } from '../models/erreurs-mot-de-passe';
import { ProfilService } from '../services/profil-service';
import { aDesErreurs, verifierMotDePasse, verifierProfil } from '../utils/validation';
import { AuthService } from '../services/auth-service';

const SANS_ERREUR: ErreursMotDePasse = { ancien: '', nouveau: '', confirmation: '' };

@Injectable({ providedIn: 'root' })
export class PageProfilViewmodel {
  private profilService = inject(ProfilService);
  private router = inject(Router);
  private authService = inject(AuthService);

  compte = signal<Compte | null>(null);
  message = signal('');
  erreurProfil = signal('');
  erreursMotDePasse = signal<ErreursMotDePasse>(SANS_ERREUR);

  constructor() {
    this.profilService.lireMonProfil().subscribe((resultat: Compte) => {
      this.compte.set(resultat);
    });
  }

  ouvrirProfil() {
    this.router.navigate(['/profil']);
  }

  ouvrirModifier() {
    this.erreurProfil.set('');
    this.message.set('');
    this.router.navigate(['/profil/modifier']);
  }

  ouvrirMotDePasse() {
    this.erreursMotDePasse.set(SANS_ERREUR);
    this.message.set('');
    this.router.navigate(['/profil/mot-de-passe']);
  }

  validerProfil(donnees: DonneesProfil) {
    const probleme = verifierProfil(donnees.nom, donnees.telephone);
    if (probleme !== '') {
      this.erreurProfil.set(probleme);
      return;
    }
    this.profilService.modifierMonProfil(donnees).subscribe((resultat: Compte) => {
      this.compte.set(resultat);
      this.erreurProfil.set('');
      this.message.set('Profil mis à jour');
      this.router.navigate(['/profil']);
    });
  }

  validerMotDePasse(donnees: DonneesMotDePasse) {
    const erreurs = verifierMotDePasse(donnees.ancien, donnees.nouveau, donnees.confirmation);
    this.erreursMotDePasse.set(erreurs);
    if (aDesErreurs(erreurs)) {
      return;
    }
    this.profilService.changerMotDePasse(donnees.ancien, donnees.nouveau).subscribe(() => {
      this.message.set('Mot de passe modifié');
      this.router.navigate(['/profil']);
    });
  }

  seDeconnecter() {
    this.authService.seDeconnecter();
    this.router.navigate(['/connexion']);
  }
}