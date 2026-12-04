import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../environments/environment';
import { Compte, DonneesProfil } from '../models/compte';

interface CompteApi {
  idCompte: number;
  identifiant: string;
  nom: string;
  contact: string | null;
  nature: string;
  langue: string;
  statut: string;
  dateCreation: string;
}

function versCompte(api: CompteApi): Compte {
  return {
    nom: api.nom,
    telephone: api.contact ?? '',
    identifiant: api.identifiant,
    langue: api.langue === 'EN' ? 'English' : 'Français',
    type: api.nature,
    statut: api.statut,
    creeLe: new Date(api.dateCreation).toLocaleDateString('fr-FR'),
    derniereConnexion: '',
  };
}

@Injectable({ providedIn: 'root' })
export class ProfilService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.gatewayUrl;

  lireMonProfil(): Observable<Compte> {
    return this.http.get<CompteApi>(`${this.base}/api/profil`).pipe(map(versCompte));
  }

  modifierMonProfil(donnees: DonneesProfil): Observable<Compte> {
    return this.http
      .patch<CompteApi>(`${this.base}/api/profil`, {
        nom: donnees.nom,
        contact: donnees.telephone,
        langue: donnees.langue === 'English' ? 'EN' : 'FR',
      })
      .pipe(map(versCompte));
  }

  changerMotDePasse(ancien: string, nouveau: string): Observable<void> {
    return this.http.patch<void>(`${this.base}/api/profil/mot-de-passe`, {
      motDePasseActuel: ancien,
      nouveauMotDePasse: nouveau,
    });
  }
}
