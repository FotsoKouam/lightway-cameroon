import { Component, input } from '@angular/core';
import { CouleurPastille } from '../../models/couleur-pastille';
import { NomIcone } from '../../models/nom-icone';
import { Icone } from '../icone/icone';

@Component({
  selector: 'app-puce-icone',
  imports: [Icone],
  templateUrl: './puce-icone.html',
  styleUrl: './puce-icone.scss',
})
export class PuceIcone {
  nom = input.required<NomIcone>();
  couleur = input<CouleurPastille>('bleu');
}