import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, map, share, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Identifiants } from '../models/identifiants';

interface PaireJetons {
  accessToken: string;
  refreshToken: string;
}

interface ReponseSession extends PaireJetons {
  compte: { idCompte: number; identifiant: string; nom: string; nature: string };
}

const CLE_ACCES = 'accessToken';
const CLE_RAFRAICHISSEMENT = 'refreshToken';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.gatewayUrl;
  private rafraichissementEnCours: Observable<string> | null = null;

  connecte = signal(!!localStorage.getItem(CLE_RAFRAICHISSEMENT));

  jetonAcces(): string | null {
    return localStorage.getItem(CLE_ACCES);
  }

  seConnecter(donnees: Identifiants): Observable<ReponseSession> {
    return this.http
      .post<ReponseSession>(`${this.base}/api/auth/login`, {
        identifiant: donnees.identifiant,
        motDePasse: donnees.motDePasse,
      })
      .pipe(
        tap((reponse) => {
          if (reponse.compte.nature === 'ADMINISTRATEUR') {
            this.enregistrer(reponse);
            return;
          }
          // Plateforme réservée aux administrateurs : la session ouverte est aussitôt révoquée
          this.http
            .post<void>(`${this.base}/api/auth/logout`, { refreshToken: reponse.refreshToken })
            .subscribe({ error: () => undefined });
        }),
      );
  }

  // Un seul renouvellement à la fois : les requêtes qui échouent en même temps attendent le même
  rafraichir(): Observable<string> {
    const refreshToken = localStorage.getItem(CLE_RAFRAICHISSEMENT) ?? '';
    this.rafraichissementEnCours ??= this.http
      .post<PaireJetons>(`${this.base}/api/auth/refresh`, { refreshToken })
      .pipe(
        tap((jetons) => this.enregistrer(jetons)),
        map((jetons) => jetons.accessToken),
        finalize(() => (this.rafraichissementEnCours = null)),
        share(),
      );
    return this.rafraichissementEnCours;
  }

  seDeconnecter(): void {
    const refreshToken = localStorage.getItem(CLE_RAFRAICHISSEMENT);
    this.terminerSession();
    if (refreshToken) {
      // La session locale est fermée tout de suite ; le serveur révoque le jeton en arrière-plan
      this.http.post<void>(`${this.base}/api/auth/logout`, { refreshToken }).subscribe({ error: () => undefined });
    }
  }

  terminerSession(): void {
    localStorage.removeItem(CLE_ACCES);
    localStorage.removeItem(CLE_RAFRAICHISSEMENT);
    this.connecte.set(false);
  }

  private enregistrer(jetons: PaireJetons): void {
    localStorage.setItem(CLE_ACCES, jetons.accessToken);
    localStorage.setItem(CLE_RAFRAICHISSEMENT, jetons.refreshToken);
    this.connecte.set(true);
  }
}
