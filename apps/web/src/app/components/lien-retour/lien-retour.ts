import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-lien-retour',
  templateUrl: './lien-retour.html',
  styleUrl: './lien-retour.scss',
})
export class LienRetour {
  texte = input.required<string>();
  clic = output<void>();
}