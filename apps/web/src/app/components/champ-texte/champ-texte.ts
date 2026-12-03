import { Component, computed, input, output, signal } from '@angular/core';
import { garderChiffres } from '../../utils/formatage';
import { Message } from '../message/message';

@Component({
  selector: 'app-champ-texte',
  imports: [Message],
  templateUrl: './champ-texte.html',
  styleUrl: './champ-texte.scss',
})
export class ChampTexte {
  libelle = input.required<string>();
  valeur = input<string>('');
  type = input<'text' | 'password' | 'tel'>('text');
  chiffresSeulement = input<boolean>(false);
  erreur = input<string>('');
  changement = output<string>();

  visible = signal(false);
  typeAffiche = computed(() => (this.type() === 'password' && this.visible() ? 'text' : this.type()));

  saisir(champ: HTMLInputElement) {
    if (this.chiffresSeulement()) {
      champ.value = garderChiffres(champ.value);
    }
    this.changement.emit(champ.value);
  }

  basculer() {
    this.visible.set(!this.visible());
  }
}