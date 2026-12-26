import { Component, OnInit, input, output, signal } from '@angular/core';
import { Compte, DonneesProfil, Langue } from '../../../models/compte';
import { Avatar } from '../../../components/avatar/avatar';
import { Carte } from '../../../components/carte/carte';
import { ChampTexte } from '../../../components/champ-texte/champ-texte';
import { BasculeLangue } from '../../../components/bascule-langue/bascule-langue';
import { Message } from '../../../components/message/message';
import { Bouton } from '../../../components/bouton/bouton';
import { LienRetour } from '../../../components/lien-retour/lien-retour';

@Component({
  selector: 'app-modifier-profil-view',
  imports: [Avatar, Carte, ChampTexte, BasculeLangue, Message, Bouton, LienRetour],
  templateUrl: './modifier-profil-view.html',
  styleUrl: './modifier-profil-view.scss',
})
export class ModifierProfilView implements OnInit {
  compte = input.required<Compte>();
  erreur = input<string>('');
  enregistrement = input<boolean>(false);
  enregistrer = output<DonneesProfil>();
  annuler = output<void>();
  retour = output<void>();

  nom = signal('');
  telephone = signal('');
  langue = signal<Langue>('Français');

  ngOnInit() {
    const infos = this.compte();
    this.nom.set(infos.nom);
    this.telephone.set(infos.telephone);
    this.langue.set(infos.langue);
  }

  valider(evenement?: Event) {
    evenement?.preventDefault();
    if (this.enregistrement()) return;
    this.enregistrer.emit({
      nom: this.nom(),
      telephone: this.telephone(),
      langue: this.langue(),
    });
  }
}