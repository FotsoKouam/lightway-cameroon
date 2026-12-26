import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Avatar } from '../../../components/avatar/avatar';
import { Bouton } from '../../../components/bouton/bouton';
import { Carte } from '../../../components/carte/carte';
import { DialogueConfirmation } from '../../../components/dialogue-confirmation/dialogue-confirmation';
import { LienRetour } from '../../../components/lien-retour/lien-retour';
import { Message } from '../../../components/message/message';
import { Pastille } from '../../../components/pastille/pastille';
import { CompteDetail } from '../../../models/compte-detail';
import { ComptesService } from '../../../services/comptes-service';
import { NotificationsService } from '../../../services/notifications-service';
import { couleurStatut, estBloque } from '../../../utils/comptes';
import { messageErreur } from '../../../utils/erreurs';
import { formaterDate } from '../../../utils/formatage';

type ActionDetail = 'bloquer' | 'activer';

interface Ligne {
  titre: string;
  valeur: string;
}

@Component({
  selector: 'app-page-detail-compte',
  imports: [Avatar, Bouton, Carte, DialogueConfirmation, LienRetour, Message, Pastille],
  templateUrl: './page-detail-compte.html',
  styleUrl: './page-detail-compte.scss',
})
export class PageDetailCompte implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private comptesService = inject(ComptesService);
  private notifications = inject(NotificationsService);

  compte = signal<CompteDetail | null>(null);
  chargement = signal(true);
  erreur = signal('');
  confirmation = signal<ActionDetail | null>(null);
  enCours = signal(false);

  private identifiant = '';

  couleur = computed(() => {
    const compte = this.compte();
    return compte ? couleurStatut(compte.statut) : ('gris' as const);
  });

  peutBloquer = computed(() => {
    const compte = this.compte();
    return !!compte && compte.statut === 'Actif' && compte.nature !== 'Administrateur';
  });

  peutActiver = computed(() => {
    const compte = this.compte();
    return !!compte && (estBloque(compte.statut) || compte.statut === 'En attente');
  });

  libelleActivation = computed(() => (this.compte()?.statut === 'En attente' ? 'Valider le compte' : 'Débloquer le compte'));

  informations = computed<Ligne[]>(() => {
    const compte = this.compte();
    if (!compte) return [];
    const lignes: Ligne[] = [
      { titre: 'Type de compte', valeur: compte.nature },
      { titre: 'Identifiant', valeur: compte.identifiant },
      { titre: 'Contact', valeur: compte.contact ?? '—' },
      { titre: 'Langue', valeur: compte.langue === 'EN' ? 'English' : 'Français' },
      { titre: 'Créé le', valeur: compte.dateCreation ? formaterDate(compte.dateCreation) : '—' },
    ];
    if (compte.reputation !== null) {
      lignes.push({ titre: 'Réputation', valeur: `${compte.reputation} / 5` });
    }
    return lignes;
  });

  ngOnInit() {
    this.identifiant = this.route.snapshot.paramMap.get('identifiant') ?? '';
    this.charger();
  }

  charger() {
    this.chargement.set(true);
    this.erreur.set('');
    this.comptesService.lireDetail(this.identifiant).subscribe({
      next: (compte) => {
        this.compte.set(compte);
        this.chargement.set(false);
      },
      error: (erreur: unknown) => {
        this.chargement.set(false);
        this.erreur.set(messageErreur(erreur, 'Impossible de charger ce compte.'));
      },
    });
  }

  demander(action: ActionDetail) {
    this.confirmation.set(action);
  }

  annuler() {
    if (!this.enCours()) this.confirmation.set(null);
  }

  confirmer(motif: string) {
    const action = this.confirmation();
    const compte = this.compte();
    if (!action || !compte) return;

    this.enCours.set(true);
    const requete =
      action === 'bloquer'
        ? this.comptesService.bloquer(compte.identifiant, motif)
        : this.comptesService.activer(compte.identifiant);

    requete.subscribe({
      next: (misAJour) => {
        this.compte.set(misAJour);
        this.enCours.set(false);
        this.confirmation.set(null);
        this.notifications.succes(action === 'bloquer' ? 'Le compte a été bloqué.' : 'Le compte est de nouveau actif.');
      },
      error: (erreur: unknown) => {
        this.enCours.set(false);
        this.confirmation.set(null);
        this.notifications.erreur(messageErreur(erreur, 'L’opération a échoué.'));
      },
    });
  }

  retour() {
    this.router.navigate(['/dashboard']);
  }
}
