import { Component, input } from '@angular/core';
import { CouleurPastille } from '../../models/couleur-pastille';
import { NomIcone } from '../../models/nom-icone';
import { Pastille } from '../pastille/pastille';
import { PuceIcone } from '../puce-icone/puce-icone';

@Component({
  selector: 'app-carte-statistique',
  imports: [Pastille, PuceIcone],
  templateUrl: './carte-statistique.html',
  styleUrl: './carte-statistique.scss',
})
export class CarteStatistique {
  titre = input.required<string>();
  valeur = input<string | number>('');
  chargement = input<boolean>(false);
  etiquette = input<string>('');
  note = input<string>('');
  icone = input.required<NomIcone>();
  couleur = input<CouleurPastille>('bleu');
  couleurEtiquette = input<CouleurPastille>('bleu');
}