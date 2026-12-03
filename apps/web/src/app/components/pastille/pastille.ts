import { Component, input } from '@angular/core';
import { CouleurPastille } from '../../models/couleur-pastille';

@Component({
  selector: 'app-pastille',
  templateUrl: './pastille.html',
  styleUrl: './pastille.scss',
})
export class Pastille {
  texte = input.required<string>();
  couleur = input<CouleurPastille>('bleu');
  point = input<boolean>(false);
}