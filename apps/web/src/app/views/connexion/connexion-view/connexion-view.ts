import { Component, input, output, signal } from '@angular/core';
import { Identifiants } from '../../../models/identifiants';
import { Bouton } from '../../../components/bouton/bouton';
import { ChampTexte } from '../../../components/champ-texte/champ-texte';
import { Icone } from '../../../components/icone/icone';
import { Message } from '../../../components/message/message';

@Component({
  selector: 'app-connexion-view',
  imports: [Bouton, ChampTexte, Icone, Message],
  templateUrl: './connexion-view.html',
  styleUrl: './connexion-view.scss',
})
export class ConnexionView {
  erreur = input<string>('');
  info = input<string>('');
  chargement = input<boolean>(false);
  connexion = output<Identifiants>();

  identifiant = signal('');
  motDePasse = signal('');

  soumettre(event: Event) {
    event.preventDefault();
    this.connexion.emit({ identifiant: this.identifiant(), motDePasse: this.motDePasse() });
  }
}
