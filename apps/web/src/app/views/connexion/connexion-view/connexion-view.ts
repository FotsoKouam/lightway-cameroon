import { Component, input, output, signal } from '@angular/core';
import { Langue } from '../../../models/compte';
import { Identifiants } from '../../../models/identifiants';
import { BasculeLangue } from '../../../components/bascule-langue/bascule-langue';
import { Bouton } from '../../../components/bouton/bouton';
import { ChampTexte } from '../../../components/champ-texte/champ-texte';
import { Message } from '../../../components/message/message';

@Component({
  selector: 'app-connexion-view',
  imports: [BasculeLangue, Bouton, ChampTexte, Message],
  templateUrl: './connexion-view.html',
  styleUrl: './connexion-view.scss',
})
export class ConnexionView {
  erreur = input<string>('');
  langue = input.required<Langue>();
  connexion = output<Identifiants>();
  changerLangue = output<Langue>();

  identifiant = signal('');
  motDePasse = signal('');

  valider() {
    this.connexion.emit({ identifiant: this.identifiant(), motDePasse: this.motDePasse() });
  }

  soumettre(event: Event) {
    event.preventDefault();
    this.valider();
  }
}