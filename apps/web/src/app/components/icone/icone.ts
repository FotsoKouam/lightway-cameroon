import { Component, input } from '@angular/core';
import { NomIcone } from '../../models/nom-icone';

@Component({
  selector: 'app-icone',
  templateUrl: './icone.html',
  styleUrl: './icone.scss',
})
export class Icone {
  nom = input.required<NomIcone>();
  taille = input<number>(20);
}