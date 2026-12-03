import { Component, computed, input, output } from '@angular/core';
import { Compte } from '../../../models/compte';
import { LigneInfo } from '../../../models/ligne-info';
import { Avatar } from '../../../components/avatar/avatar';
import { Pastille } from '../../../components/pastille/pastille';
import { CarteInfos } from '../../../components/carte-infos/carte-infos';
import { Message } from '../../../components/message/message';
import { Bouton } from '../../../components/bouton/bouton';
import { Carte } from '../../../components/carte/carte';

@Component({
  selector: 'app-profil-view',
  imports: [Avatar, Pastille, CarteInfos, Message, Bouton, Carte],
  templateUrl: './profil-view.html',
  styleUrl: './profil-view.scss',
})
export class ProfilView {
  compte = input.required<Compte>();
  message = input<string>('');
  modifier = output<void>();
  motDePasse = output<void>();
  deconnexion = output<void>();

  lignes = computed<LigneInfo[]>(() => {
    const infos = this.compte();
    return [
      { titre: 'Identifiant', valeur: infos.identifiant },
      { titre: 'Téléphone', valeur: infos.telephone },
      { titre: 'Langue', valeur: infos.langue },
      { titre: 'Créé le', valeur: infos.creeLe },
      { titre: 'Dernière connexion', valeur: infos.derniereConnexion },
    ];
  });
}