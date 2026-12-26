import { Component, input, output } from '@angular/core';
import { Icone } from '../icone/icone';

@Component({
  selector: 'app-lien-retour',
  imports: [Icone],
  templateUrl: './lien-retour.html',
  styleUrl: './lien-retour.scss',
})
export class LienRetour {
  texte = input.required<string>();
  clic = output<void>();
}
