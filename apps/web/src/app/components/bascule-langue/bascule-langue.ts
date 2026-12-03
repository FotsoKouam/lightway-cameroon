import { Component, input, output } from '@angular/core';
import { Langue } from '../../models/compte';

@Component({
  selector: 'app-bascule-langue',
  templateUrl: './bascule-langue.html',
  styleUrl: './bascule-langue.scss',
})
export class BasculeLangue {
  valeur = input.required<Langue>();
  courte = input<boolean>(false);
  changement = output<Langue>();
  options: Langue[] = ['Français', 'English'];

  etiquette(option: Langue): string {
    if (!this.courte()) {
      return option;
    }
    return option === 'Français' ? 'FR' : 'EN';
  }
}