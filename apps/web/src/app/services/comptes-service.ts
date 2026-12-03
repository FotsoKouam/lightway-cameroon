import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { CompteResume, StatutCompte } from '../models/compte-resume';
import { OperationJournal, TypeOperation } from '../models/operation-journal';
import { StatistiquesComptes } from '../models/statistiques';

@Injectable({ providedIn: 'root' })
export class ComptesService {
  private comptes: CompteResume[] = [
    { identifiant: 'anina.ngo', nom: 'Anina Ngo', detail: '+237 6XX XX XX XX', nature: 'Conducteur', statut: 'Actif' },
    { identifiant: 'organisme.routier', nom: 'Organisme routier', detail: 'Exemple', nature: 'Institution', statut: 'En attente de droits' },
    { identifiant: 'transcam', nom: 'TransCam Logistics', detail: 'Exemple', nature: 'Entreprise', statut: 'En attente de droits' },
    { identifiant: 'paul.essomba', nom: 'Paul Essomba', detail: '+237 6XX XX XX XX', nature: 'Utilisateur', statut: 'Bloqué' },
    { identifiant: 'admin01', nom: 'Admin principal', detail: 'admin01', nature: 'Administrateur', statut: 'Actif' },
    { identifiant: 'marie.tchoumi', nom: 'Marie Tchoumi', detail: '+237 6XX XX XX XX', nature: 'Conducteur', statut: 'Actif' },
    { identifiant: 'jean.mbarga', nom: 'Jean Mbarga', detail: '+237 6XX XX XX XX', nature: 'Utilisateur', statut: 'Actif' },
  ];

  private journal: OperationJournal[] = [
    { id: 1, type: 'droits', titre: 'Droits attribués', detail: 'admin01 · TransCam · 12 min' },
    { id: 2, type: 'blocage', titre: 'Compte bloqué', detail: 'admin01 · P. Essomba · 28 min' },
    { id: 3, type: 'creation', titre: 'Administrateur créé', detail: 'admin01 · il y a 1 h' },
    { id: 4, type: 'verrouillage', titre: 'Verrouillage temporaire', detail: '5 échecs de connexion · 2 h' },
    { id: 5, type: 'connexion', titre: 'Connexion admin', detail: 'admin01 · il y a 3 h' },
  ];

  private prochainId = 6;

  lireComptes(): Observable<CompteResume[]> {
    return of(this.comptes);
  }

  lireStatistiques(): Observable<StatistiquesComptes> {
    return of({
      comptesActifs: 128,
      nouveauxCetteSemaine: 12,
      enAttenteDroits: this.compter('En attente de droits'),
      comptesBloques: this.compter('Bloqué'),
      consentementPosition: 82,
    });
  }

  lireJournal(): Observable<OperationJournal[]> {
    return of(this.journal);
  }

  bloquer(identifiant: string): Observable<CompteResume[]> {
    return this.changerStatut(identifiant, 'Bloqué', 'blocage', 'Compte bloqué');
  }

  debloquer(identifiant: string): Observable<CompteResume[]> {
    return this.changerStatut(identifiant, 'Actif', 'droits', 'Compte débloqué');
  }

  attribuerDroits(identifiant: string): Observable<CompteResume[]> {
    return this.changerStatut(identifiant, 'Actif', 'droits', 'Droits attribués');
  }

  private compter(statut: StatutCompte): number {
    return this.comptes.filter((compte) => compte.statut === statut).length;
  }

  private changerStatut(
    identifiant: string,
    statut: StatutCompte,
    type: TypeOperation,
    titre: string,
  ): Observable<CompteResume[]> {
    this.comptes = this.comptes.map((compte) =>
      compte.identifiant === identifiant
        ? { identifiant: compte.identifiant, nom: compte.nom, detail: compte.detail, nature: compte.nature, statut: statut }
        : compte,
    );
    const operation: OperationJournal = {
      id: this.prochainId,
      type: type,
      titre: titre,
      detail: 'admin01 · ' + identifiant + ' · à l’instant',
    };
    this.prochainId = this.prochainId + 1;
    this.journal = [operation].concat(this.journal).slice(0, 5);
    return of(this.comptes);
  }
}