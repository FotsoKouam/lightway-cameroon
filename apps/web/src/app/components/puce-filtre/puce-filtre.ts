import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-puce-filtre',
  templateUrl: './puce-filtre.html',
  styleUrl: './puce-filtre.scss',
})
export class PuceFiltre {
  texte = input.required<string>();
  compteur = input<number | null>(null);
  actif = input<boolean>(false);
  clic = output<void>();
}
