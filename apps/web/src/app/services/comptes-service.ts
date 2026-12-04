import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { CompteResume, StatutCompte } from '../models/compte-resume';
import { OperationJournal, TypeOperation } from '../models/operation-journal';
import { StatistiquesComptes } from '../models/statistiques';

// Forme renvoyée par GET /api/admin/comptes
interface PageComptesApi {
  comptes: CompteApi[];
  total: number;
  page: number;
  totalPages: number;
}

interface CompteApi {
  idCompte: number;
  identifiant: string;
  nom: string;
  contact: string | null;
  nature: string;
  statut: string;
}

interface StatistiquesApi {
  comptesActifs: number;
  nouveauxCetteSemaine: number;
  enAttenteDroits: number;
  comptesBloques: number;
  consentementPosition: number;
}

interface EntreeJournalApi {
  id: number;
  dateHeure: string;
  typeAction: string;
  detail: string | null;
  auteurNom: string | null;
  auteurIdentifiant: string | null;
}

// Mapping backend → modèles Angular

const NATURE_LABEL: Record<string, CompteResume['nature']> = {
  UTILISATEUR: 'Utilisateur',
  CONDUCTEUR: 'Conducteur',
  ADMINISTRATEUR: 'Administrateur',
  ENTREPRISE: 'Entreprise',
  INSTITUTION: 'Institution',
};

const STATUT_LABEL: Record<string, StatutCompte> = {
  ACTIF: 'Actif',
  BLOQUE: 'Bloqué',
  BLOQUE_TEMPORAIREMENT: 'Bloqué',
  EN_ATTENTE_DROITS: 'En attente de droits',
};

const TYPE_OPERATION: Record<string, TypeOperation> = {
  CONNEXION_ADMIN: 'connexion',
  CREATION: 'creation',
  ATTRIBUTION_DROITS: 'droits',
  VALIDATION: 'droits',
  MODIFICATION: 'droits',
  BLOCAGE: 'blocage',
  DESACTIVATION: 'blocage',
  REJET: 'blocage',
};

const TITRE_ACTION: Record<string, string> = {
  CONNEXION_ADMIN: 'Connexion admin',
  CREATION: 'Compte créé',
  ATTRIBUTION_DROITS: 'Droits attribués',
  VALIDATION: 'Compte validé',
  MODIFICATION: 'Profil modifié',
  BLOCAGE: 'Compte bloqué',
  DESACTIVATION: 'Compte désactivé',
  REJET: 'Demande rejetée',
};

function versCompteResume(api: CompteApi): CompteResume {
  return {
    identifiant: api.identifiant,
    nom: api.nom,
    detail: api.contact ?? api.identifiant,
    nature: NATURE_LABEL[api.nature] ?? (api.nature as CompteResume['nature']),
    statut: STATUT_LABEL[api.statut] ?? 'Actif',
  };
}

function versOperationJournal(api: EntreeJournalApi): OperationJournal {
  const type = (TYPE_OPERATION[api.typeAction] ?? 'connexion') as TypeOperation;

  // BLOCAGE avec 'temporaire' dans le detail = verrouillage automatique
  const typeAffiche: TypeOperation =
    api.typeAction === 'BLOCAGE' && api.detail?.toLowerCase().includes('temporaire') ? 'verrouillage' : type;

  const auteur = api.auteurIdentifiant ?? 'système';
  const quand = new Date(api.dateHeure).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const detail = api.detail ? `${auteur} · ${api.detail} · ${quand}` : `${auteur} · ${quand}`;

  return {
    id: api.id,
    type: typeAffiche,
    titre: TITRE_ACTION[api.typeAction] ?? api.typeAction,
    detail,
  };
}

@Injectable({ providedIn: 'root' })
export class ComptesService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.gatewayUrl;

  lireComptes(): Observable<CompteResume[]> {
    return this.http
      .get<PageComptesApi>(`${this.base}/api/admin/comptes?limite=100`)
      .pipe(map((page) => page.comptes.map(versCompteResume)));
  }

  lireStatistiques(): Observable<StatistiquesComptes> {
    return this.http.get<StatistiquesApi>(`${this.base}/api/admin/statistiques`);
  }

  lireJournal(): Observable<OperationJournal[]> {
    return this.http
      .get<EntreeJournalApi[]>(`${this.base}/api/admin/journal`)
      .pipe(map((entrees) => entrees.slice(0, 5).map(versOperationJournal)));
  }

  lireDetail(identifiant: string): Observable<CompteApi> {
    return this.http.get<CompteApi>(`${this.base}/api/admin/comptes/${encodeURIComponent(identifiant)}`);
  }

  creerAdministrateur(payload: {
    nom: string;
    identifiant: string;
    motDePasse: string;
    contact: string;
    langue: 'FR' | 'EN';
  }): Observable<CompteApi> {
    return this.http.post<CompteApi>(`${this.base}/api/admin/comptes`, payload);
  }

  bloquer(identifiant: string): Observable<CompteResume[]> {
    return this.http
      .patch<CompteApi>(`${this.base}/api/admin/comptes/${encodeURIComponent(identifiant)}/statut`, {
        statut: 'BLOQUE',
      })
      .pipe(map(() => []));
  }

  debloquer(identifiant: string): Observable<CompteResume[]> {
    return this.http
      .patch<CompteApi>(`${this.base}/api/admin/comptes/${encodeURIComponent(identifiant)}/statut`, {
        statut: 'ACTIF',
      })
      .pipe(map(() => []));
  }

  attribuerDroits(identifiant: string): Observable<CompteResume[]> {
    return this.http
      .patch<CompteApi>(`${this.base}/api/admin/comptes/${encodeURIComponent(identifiant)}/statut`, {
        statut: 'ACTIF',
      })
      .pipe(map(() => []));
  }
}
