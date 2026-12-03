import { Component, inject } from '@angular/core';
import { PageProfilViewmodel } from '../../../viewmodels/page-profil-viewmodel';
import { MotDePasseView } from '../mot-de-passe-view/mot-de-passe-view';

@Component({
  selector: 'app-page-mot-de-passe',
  imports: [MotDePasseView],
  templateUrl: './page-mot-de-passe.html',
  styleUrl: './page-mot-de-passe.scss',
})
export class PageMotDePasse {
  vm = inject(PageProfilViewmodel);
}