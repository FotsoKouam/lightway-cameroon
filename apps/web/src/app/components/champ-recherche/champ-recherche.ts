import { Component, input, output } from '@angular/core';
import { Icone } from '../icone/icone';

@Component({
  selector: 'app-champ-recherche',
  imports: [Icone],
  templateUrl: './champ-recherche.html',
  styleUrl: './champ-recherche.scss',
})
export class ChampRecherche {
  placeholder = input<string>('');
  valeur = input<string>('');
  changement = output<string>();
}