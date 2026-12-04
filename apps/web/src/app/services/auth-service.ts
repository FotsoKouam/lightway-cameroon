import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { Identifiants } from '../models/identifiants';

interface ReponseSession {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  compte: {
    idCompte: number;
    identifiant: string;
    nom: string;
    nature: string;
  };
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  connecte = signal(!!localStorage.getItem('accessToken'));

  private readonly http = inject(HttpClient);
  private readonly base = environment.gatewayUrl;

  seConnecter(donnees: Identifiants): Observable<ReponseSession> {
    return this.http
      .post<ReponseSession>(`${this.base}/api/auth/login`, {
        identifiant: donnees.identifiant,
        motDePasse: donnees.motDePasse,
      })
      .pipe(
        tap((rep) => {
          localStorage.setItem('accessToken', rep.accessToken);
          localStorage.setItem('refreshToken', rep.refreshToken);
          this.connecte.set(true);
        }),
      );
  }

  seDeconnecter(): Observable<void> {
    const refreshToken = localStorage.getItem('refreshToken') ?? '';
    return this.http
      .post<void>(`${this.base}/api/auth/logout`, { refreshToken })
      .pipe(
        tap({
          finalize: () => {
            localStorage.removeItem('accessToken');
            localStorage.removeItem('refreshToken');
            this.connecte.set(false);
          },
        }),
      );
  }
}
