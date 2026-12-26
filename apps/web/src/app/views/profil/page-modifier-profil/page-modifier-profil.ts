import { Component, inject } from '@angular/core';
import { Bouton } from '../../../components/bouton/bouton';
import { Message } from '../../../components/message/message';
import { PageProfilViewmodel } from '../../../viewmodels/page-profil-viewmodel';
import { ModifierProfilView } from '../modifier-profil-view/modifier-profil-view';

@Component({
  selector: 'app-page-modifier-profil',
  imports: [Bouton, Message, ModifierProfilView],
  templateUrl: './page-modifier-profil.html',
  styleUrl: './page-modifier-profil.scss',
})
export class PageModifierProfil {
  vm = inject(PageProfilViewmodel);
}
