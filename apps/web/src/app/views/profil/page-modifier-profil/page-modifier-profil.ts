import { Component, inject } from '@angular/core';
import { PageProfilViewmodel } from '../../../viewmodels/page-profil-viewmodel';
import { ModifierProfilView } from '../modifier-profil-view/modifier-profil-view';

@Component({
  selector: 'app-page-modifier-profil',
  imports: [ModifierProfilView],
  templateUrl: './page-modifier-profil.html',
  styleUrl: './page-modifier-profil.scss',
})
export class PageModifierProfil {
  vm = inject(PageProfilViewmodel);
}