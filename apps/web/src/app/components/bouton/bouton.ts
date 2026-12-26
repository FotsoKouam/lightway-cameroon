import { Component, input, output } from '@angular/core';
import { NomIcone } from '../../models/nom-icone';
import { Icone } from '../icone/icone';

@Component({
  selector: 'app-bouton',
  imports: [Icone],
  templateUrl: './bouton.html',
  styleUrl: './bouton.scss',
})
export class Bouton {
  texte = input.required<string>();
  variante = input<'plein' | 'contour' | 'danger' | 'danger-plein' | 'fantome'>('plein');
  petit = input<boolean>(false);
  type = input<'button' | 'submit' | 'reset'>('button');
  icone = input<NomIcone | null>(null);
  chargement = input<boolean>(false);
  desactive = input<boolean>(false);
  clic = output<void>();
}
