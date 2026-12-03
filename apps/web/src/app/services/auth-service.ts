import { Injectable, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { Identifiants } from '../models/identifiants';

@Injectable({ providedIn: 'root' })
export class AuthService {
  connecte = signal(localStorage.getItem('connecte') === 'oui');

  seConnecter(donnees: Identifiants): Observable<boolean> {
    const valide = donnees.identifiant === 'admin01' && donnees.motDePasse === 'motdepasse1';
    if (valide) {
      localStorage.setItem('connecte', 'oui');
      this.connecte.set(true);
    }
    return of(valide);
  }

  seDeconnecter() {
    localStorage.removeItem('connecte');
    this.connecte.set(false);
  }
}