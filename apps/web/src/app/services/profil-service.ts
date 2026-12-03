import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Compte, DonneesProfil } from '../models/compte';

@Injectable({ providedIn: 'root' })
export class ProfilService {
  private compte: Compte = {
    nom: 'Administrateur principal',
    telephone: '+237 6XX XX XX XX',
    identifiant: 'admin01',
    langue: 'Français',
    type: 'Administrateur',
    statut: 'Actif',
    creeLe: '12/11/2026',
    derniereConnexion: '21/11/2026 09:12',
  };

  private motDePasse = 'motdepasse1';

  lireMonProfil(): Observable<Compte> {
    return of(this.compte);
  }

  modifierMonProfil(donnees: DonneesProfil): Observable<Compte> {
    this.compte = {
      nom: donnees.nom,
      telephone: donnees.telephone,
      identifiant: this.compte.identifiant,
      langue: donnees.langue,
      type: this.compte.type,
      statut: this.compte.statut,
      creeLe: this.compte.creeLe,
      derniereConnexion: this.compte.derniereConnexion,
    };
    return of(this.compte);
  }

  changerMotDePasse(ancien: string, nouveau: string): Observable<void> {
    if (ancien === this.motDePasse) {
      this.motDePasse = nouveau;
    }
    return of(undefined);
  }
}