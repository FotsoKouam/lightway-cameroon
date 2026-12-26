import { Component, inject } from '@angular/core';
import { Bouton } from '../../../components/bouton/bouton';
import { Message } from '../../../components/message/message';
import { PageProfilViewmodel } from '../../../viewmodels/page-profil-viewmodel';
import { ProfilView } from '../profil-view/profil-view';

@Component({
  selector: 'app-page-profil',
  imports: [Bouton, Message, ProfilView],
  templateUrl: './page-profil.html',
  styleUrl: './page-profil.scss',
})
export class PageProfil {
  vm = inject(PageProfilViewmodel);
}
