import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Bouton } from '../../../components/bouton/bouton';
import { LienRetour } from '../../../components/lien-retour/lien-retour';
import { Message } from '../../../components/message/message';
import { Pastille } from '../../../components/pastille/pastille';
import { ComptesService } from '../../../services/comptes-service';
import { couleurStatut } from '../../../utils/comptes';

interface DetailCompte {
  idCompte: number;
  identifiant: string;
  nom: string;
  contact: string | null;
  nature: string;
  statut: string;
  langue: string;
}

@Component({
  selector: 'app-page-detail-compte',
  imports: [Bouton, LienRetour, Message, Pastille],
  templateUrl: './page-detail-compte.html',
  styleUrl: './page-detail-compte.scss',
})
export class PageDetailCompte implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private comptesService = inject(ComptesService);

  compte = signal<DetailCompte | null>(null);
  message = signal('');
  erreur = signal('');
  enCours = signal(false);

  ngOnInit() {
    const identifiant = this.route.snapshot.paramMap.get('identifiant') ?? '';
    this.comptesService.lireDetail(identifiant).subscribe({
      next: (data) => this.compte.set(data as unknown as DetailCompte),
      error: () => this.erreur.set('Impossible de charger le compte.'),
    });
  }

  get statutLabel(): string {
    const s = this.compte()?.statut ?? '';
    const labels: Record<string, string> = {
      ACTIF: 'Actif',
      BLOQUE: 'Bloqué',
      BLOQUE_TEMPORAIREMENT: 'Bloqué',
      EN_ATTENTE_DROITS: 'En attente de droits',
    };
    return labels[s] ?? s;
  }

  get couleur() {
    return couleurStatut(this.statutLabel as 'Actif' | 'Bloqué' | 'En attente de droits');
  }

  get peutBloquer(): boolean {
    return this.compte()?.statut === 'ACTIF';
  }

  get peutDebloquer(): boolean {
    const s = this.compte()?.statut;
    return s === 'BLOQUE' || s === 'BLOQUE_TEMPORAIREMENT';
  }

  get peutAttribuer(): boolean {
    return this.compte()?.statut === 'EN_ATTENTE_DROITS';
  }

  bloquer() {
    const id = this.compte()?.identifiant;
    if (!id) return;
    this.enCours.set(true);
    this.comptesService.bloquer(id).subscribe({
      next: () => { this.message.set('Compte bloqué.'); this.recharger(id); },
      error: () => { this.erreur.set('Impossible de bloquer le compte.'); this.enCours.set(false); },
    });
  }

  debloquer() {
    const id = this.compte()?.identifiant;
    if (!id) return;
    this.enCours.set(true);
    this.comptesService.debloquer(id).subscribe({
      next: () => { this.message.set('Compte débloqué.'); this.recharger(id); },
      error: () => { this.erreur.set('Impossible de débloquer le compte.'); this.enCours.set(false); },
    });
  }

  attribuer() {
    const id = this.compte()?.identifiant;
    if (!id) return;
    this.enCours.set(true);
    this.comptesService.attribuerDroits(id).subscribe({
      next: () => { this.message.set('Droits attribués.'); this.recharger(id); },
      error: () => { this.erreur.set('Impossible d\'attribuer les droits.'); this.enCours.set(false); },
    });
  }

  retour() {
    this.router.navigate(['/dashboard']);
  }

  private recharger(identifiant: string) {
    this.comptesService.lireDetail(identifiant).subscribe({
      next: (data) => { this.compte.set(data as unknown as DetailCompte); this.enCours.set(false); },
      error: () => this.enCours.set(false),
    });
  }
}
