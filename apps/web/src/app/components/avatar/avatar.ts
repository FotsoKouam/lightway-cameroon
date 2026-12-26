import { Component, computed, input } from '@angular/core';
import { initiales } from '../../utils/formatage';

const TEINTES = ['#1E3A5F', '#2F5C94', '#A8480F', '#17613D', '#6B4E9B', '#8A5A00', '#0F6E78'];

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
  // Même nom, même couleur : aide à repérer un compte d'un coup d'œil
  teinte = computed(() => {
    let somme = 0;
    for (const lettre of this.nom()) somme += lettre.charCodeAt(0);
    return TEINTES[somme % TEINTES.length];
  });
}
