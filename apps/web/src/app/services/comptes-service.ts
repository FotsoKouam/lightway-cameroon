import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../environments/environment';
import { CompteDetail } from '../models/compte-detail';
import { CompteResume, NatureCompte, StatutCompte } from '../models/compte-resume';
import { OperationJournal, TypeOperation } from '../models/operation-journal';
import { StatistiquesComptes } from '../models/statistiques';

// Formes renvoyées par le service users (GET /api/admin/...)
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
  langue: string;
  dateCreation: string;
  reputation: number | null;
  nomInstitution: string | null;
  typeInstitution: string | null;
  raisonSociale: string | null;
  secteurActivite: string | null;
  droits: { code: string; libelle: string }[];
}

interface EntreeJournalApi {
  id: number;
  dateHeure: string;
  typeAction: string;
  detail: string | null;
  auteurNom: string | null;
  auteurIdentifiant: string | null;
}

export interface DonneesAdministrateur {
  nom: string;
  identifiant: string;
  motDePasse: string;
  contact: string;
  langue: 'FR' | 'EN';
}

const NATURE_LABEL: Record<string, NatureCompte> = {
  UTILISATEUR: 'Utilisateur',
  CONDUCTEUR: 'Conducteur',
  ADMINISTRATEUR: 'Administrateur',
  ENTREPRISE: 'Entreprise',
  INSTITUTION: 'Institution',
};

const STATUT_LABEL: Record<string, StatutCompte> = {
  ACTIF: 'Actif',
  BLOQUE: 'Bloqué',
  BLOQUE_TEMPORAIREMENT: 'Verrouillé',
  EN_ATTENTE_DROITS: 'En attente',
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
  CONNEXION_ADMIN: 'Connexion administrateur',
  CREATION: 'Compte créé',
  ATTRIBUTION_DROITS: 'Droits attribués',
  VALIDATION: 'Compte validé',
  MODIFICATION: 'Compte modifié',
  BLOCAGE: 'Compte bloqué',
  DESACTIVATION: 'Compte désactivé',
  REJET: 'Demande rejetée',
};

function versCompteResume(api: CompteApi): CompteResume {
  return {
    identifiant: api.identifiant,
    nom: api.nom,
    detail: api.contact && api.contact !== api.identifiant ? `${api.identifiant} · ${api.contact}` : api.identifiant,
    nature: NATURE_LABEL[api.nature] ?? (api.nature as NatureCompte),
    statut: STATUT_LABEL[api.statut] ?? 'Actif',
    dateCreation: api.dateCreation,
  };
}

function versCompteDetail(api: CompteApi): CompteDetail {
  let organisation: CompteDetail['organisation'] = null;
  if (api.nomInstitution) {
    organisation = { libelle: 'Institution', nom: api.nomInstitution, type: api.typeInstitution ?? '—' };
  } else if (api.raisonSociale) {
    organisation = { libelle: 'Entreprise', nom: api.raisonSociale, type: api.secteurActivite ?? '—' };
  }
  return {
    identifiant: api.identifiant,
    nom: api.nom,
    contact: api.contact,
    nature: NATURE_LABEL[api.nature] ?? (api.nature as NatureCompte),
    statut: STATUT_LABEL[api.statut] ?? 'Actif',
    statutCode: api.statut,
    langue: api.langue === 'EN' ? 'English' : 'Français',
    dateCreation: api.dateCreation,
    reputation: api.reputation,
    organisation,
    droits: (api.droits ?? []).map((droit) => droit.libelle),
  };
}

function versOperationJournal(api: EntreeJournalApi): OperationJournal {
  const type = TYPE_OPERATION[api.typeAction] ?? 'connexion';
  // Un blocage dont le détail parle de « temporaire » est un verrouillage automatique
  const verrouillage = api.typeAction === 'BLOCAGE' && api.detail?.toLowerCase().includes('temporaire');
  return {
    id: api.id,
    type: verrouillage ? 'verrouillage' : type,
    titre: verrouillage ? 'Compte verrouillé automatiquement' : (TITRE_ACTION[api.typeAction] ?? api.typeAction),
    detail: api.detail ?? '',
    auteur: api.auteurNom ?? api.auteurIdentifiant ?? 'Système',
    date: api.dateHeure,
  };
}

@Injectable({ providedIn: 'root' })
export class ComptesService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.gatewayUrl}/api/admin`;

  lireComptes(): Observable<CompteResume[]> {
    return this.http
      .get<PageComptesApi>(`${this.base}/comptes`, { params: { limite: 100 } })
      .pipe(map((page) => page.comptes.map(versCompteResume)));
  }

  lireStatistiques(): Observable<StatistiquesComptes> {
    return this.http.get<StatistiquesComptes>(`${this.base}/statistiques`);
  }

  lireJournal(limite = 20): Observable<OperationJournal[]> {
    return this.http
      .get<EntreeJournalApi[]>(`${this.base}/journal`, { params: { limite } })
      .pipe(map((entrees) => entrees.map(versOperationJournal)));
  }

  lireDetail(identifiant: string): Observable<CompteDetail> {
    return this.http.get<CompteApi>(`${this.base}/comptes/${encodeURIComponent(identifiant)}`).pipe(map(versCompteDetail));
  }

  creerAdministrateur(donnees: DonneesAdministrateur): Observable<CompteDetail> {
    return this.http.post<CompteApi>(`${this.base}/comptes`, donnees).pipe(map(versCompteDetail));
  }

  bloquer(identifiant: string, motif?: string): Observable<CompteDetail> {
    return this.changerStatut(identifiant, { statut: 'BLOQUE', ...(motif ? { motif } : {}) });
  }

  // Active un compte bloqué, verrouillé ou en attente de validation
  activer(identifiant: string): Observable<CompteDetail> {
    return this.changerStatut(identifiant, { statut: 'ACTIF' });
  }

  private changerStatut(identifiant: string, corps: { statut: string; motif?: string }): Observable<CompteDetail> {
    return this.http
      .patch<CompteApi>(`${this.base}/comptes/${encodeURIComponent(identifiant)}/statut`, corps)
      .pipe(map(versCompteDetail));
  }
}
