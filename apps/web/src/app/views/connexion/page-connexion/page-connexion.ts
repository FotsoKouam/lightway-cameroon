import { Component, inject } from '@angular/core';
import { ConnexionViewmodel } from '../../../viewmodels/connexion-viewmodel';
import { ConnexionView } from '../connexion-view/connexion-view';

@Component({
  selector: 'app-page-connexion',
  imports: [ConnexionView],
  templateUrl: './page-connexion.html',
  styleUrl: './page-connexion.scss',
})
export class PageConnexion {
  vm = inject(ConnexionViewmodel);
}