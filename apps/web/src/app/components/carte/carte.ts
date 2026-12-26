import { Component, input } from '@angular/core';

@Component({
  selector: 'app-carte',
  templateUrl: './carte.html',
  styleUrl: './carte.scss',
})
export class Carte {
  titre = input<string>('');
  sousTitre = input<string>('');
}
