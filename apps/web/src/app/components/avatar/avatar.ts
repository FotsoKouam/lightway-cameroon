import { Component, computed, input } from '@angular/core';
import { initiales } from '../../utils/formatage';

@Component({
  selector: 'app-avatar',
  templateUrl: './avatar.html',
  styleUrl: './avatar.scss',
})
export class Avatar {
  nom = input.required<string>();
  taille = input<number>(72);
  clair = input<boolean>(false);
  lettres = computed(() => initiales(this.nom()));
}