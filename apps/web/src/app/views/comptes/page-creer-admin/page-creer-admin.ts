import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { BarreForce } from '../../../components/barre-force/barre-force';
import { Bouton } from '../../../components/bouton/bouton';
import { Carte } from '../../../components/carte/carte';
import { ChampTexte } from '../../../components/champ-texte/champ-texte';
import { LienRetour } from '../../../components/lien-retour/lien-retour';
import { Message } from '../../../components/message/message';
import { ComptesService } from '../../../services/comptes-service';
import { NotificationsService } from '../../../services/notifications-service';
import { erreursParChamp, messageErreur } from '../../../utils/erreurs';
import { LONGUEUR_MINIMALE, forceMotDePasse } from '../../../utils/validation';

type Champ = 'nom' | 'identifiant' | 'motDePasse' | 'confirmation' | 'contact';
type Erreurs = Record<Champ, string>;

const ERREURS_VIDES: Erreurs = { nom: '', identifiant: '', motDePasse: '', confirmation: '', contact: '' };
const FORMAT_IDENTIFIANT = /^[a-z0-9@._+-]{3,50}$/;

@Component({
  selector: 'app-page-creer-admin',
  imports: [BarreForce, Bouton, Carte, ChampTexte, FormsModule, LienRetour, Message],
  templateUrl: './page-creer-admin.html',
  styleUrl: './page-creer-admin.scss',
})
export class PageCreerAdmin {
  private comptesService = inject(ComptesService);
  private notifications = inject(NotificationsService);
  private router = inject(Router);

  nom = signal('');
  identifiant = signal('');
  motDePasse = signal('');
  confirmation = signal('');
  contact = signal('');
  langue = signal<'FR' | 'EN'>('FR');

  erreurs = signal<Erreurs>({ ...ERREURS_VIDES });
  erreurGenerale = signal('');
  enCours = signal(false);

  force = computed(() => forceMotDePasse(this.motDePasse()));

  modifier(champ: Champ, valeur: string) {
    const cible = { nom: this.nom, identifiant: this.identifiant, motDePasse: this.motDePasse, confirmation: this.confirmation, contact: this.contact }[champ];
    cible.set(champ === 'identifiant' ? valeur.toLowerCase() : valeur);
    if (this.erreurs()[champ]) {
      this.erreurs.update((e) => ({ ...e, [champ]: '' }));
    }
  }

  retour() {
    this.router.navigate(['/dashboard']);
  }

  soumettre() {
    this.erreurGenerale.set('');
    const erreurs = this.valider();
    this.erreurs.set(erreurs);
    if (Object.values(erreurs).some((e) => e !== '')) return;

    this.enCours.set(true);
    this.comptesService
      .creerAdministrateur({
        nom: this.nom().trim(),
        identifiant: this.identifiant().trim(),
        motDePasse: this.motDePasse(),
        contact: this.contact().trim(),
        langue: this.langue(),
      })
      .subscribe({
        next: (compte) => {
          this.enCours.set(false);
          this.notifications.succes(`Le compte administrateur « ${compte.nom} » a été créé.`);
          this.router.navigate(['/comptes', compte.identifiant]);
        },
        error: (erreur: unknown) => {
          this.enCours.set(false);
          const parChamp = erreursParChamp(erreur);
          const connus = Object.keys(ERREURS_VIDES);
          const champsServeur = Object.fromEntries(Object.entries(parChamp).filter(([champ]) => connus.includes(champ)));
          this.erreurs.update((e) => ({ ...e, ...champsServeur }));
          this.erreurGenerale.set(messageErreur(erreur, 'Impossible de créer l’administrateur.'));
        },
      });
  }

  private valider(): Erreurs {
    const erreurs: Erreurs = { ...ERREURS_VIDES };
    const nom = this.nom().trim();
    const identifiant = this.identifiant().trim();
    if (nom.length < 2) erreurs.nom = 'Le nom doit contenir au moins 2 caractères.';
    if (!FORMAT_IDENTIFIANT.test(identifiant)) {
      erreurs.identifiant = '3 à 50 caractères : lettres minuscules, chiffres et @ . _ + -';
    }
    if (this.motDePasse().length < LONGUEUR_MINIMALE) erreurs.motDePasse = `${LONGUEUR_MINIMALE} caractères minimum.`;
    if (this.confirmation() !== this.motDePasse()) erreurs.confirmation = 'Les mots de passe ne correspondent pas.';
    if (this.contact().trim() === '') erreurs.contact = 'Indiquez un téléphone ou un e-mail.';
    return erreurs;
  }
}
