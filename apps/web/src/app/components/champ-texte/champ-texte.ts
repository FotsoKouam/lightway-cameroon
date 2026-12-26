import { Component, computed, input, output, signal } from '@angular/core';
import { garderChiffres } from '../../utils/formatage';

let compteur = 0;

@Component({
  selector: 'app-champ-texte',
  templateUrl: './champ-texte.html',
  styleUrl: './champ-texte.scss',
})
export class ChampTexte {
  libelle = input.required<string>();
  valeur = input<string>('');
  type = input<'text' | 'password' | 'tel' | 'email'>('text');
  placeholder = input<string>('');
  aide = input<string>('');
  autocomplete = input<string>('off');
  requis = input<boolean>(false);
  desactive = input<boolean>(false);
  chiffresSeulement = input<boolean>(false);
  erreur = input<string>('');
  changement = output<string>();

  readonly id = `champ-${++compteur}`;
  visible = signal(false);
  typeAffiche = computed(() => (this.type() === 'password' && this.visible() ? 'text' : this.type()));
  descriptions = computed(() => {
    const ids = [];
    if (this.erreur()) ids.push(`${this.id}-erreur`);
    if (this.aide()) ids.push(`${this.id}-aide`);
    return ids.length ? ids.join(' ') : null;
  });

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
