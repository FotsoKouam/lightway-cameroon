import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-bouton',
  templateUrl: './bouton.html',
  styleUrl: './bouton.scss',
})
export class Bouton {
  texte = input.required<string>();
  variante = input<'plein' | 'contour' | 'danger'>('plein');
  petit = input<boolean>(false);
  type = input<'button' | 'submit' | 'reset'>('button');
  clic = output<void>();
}
