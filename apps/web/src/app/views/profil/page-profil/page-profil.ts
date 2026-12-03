import { Component, inject } from '@angular/core';
import { PageProfilViewmodel } from '../../../viewmodels/page-profil-viewmodel';
import { ProfilView } from '../profil-view/profil-view';

@Component({
  imports: [ProfilView],
  selector: 'app-page-profil',
  styleUrl: './page-profil.scss',
  templateUrl: './page-profil.html',
})
export class PageProfil {
  vm = inject(PageProfilViewmodel);
}