import { Component, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../../services/auth-service';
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
  readonly info =
    inject(ActivatedRoute).snapshot.queryParamMap.get('session') === 'expiree'
      ? 'Votre session a expiré. Reconnectez-vous pour continuer.'
      : '';

  constructor() {
    this.vm.reinitialiser();
    if (inject(AuthService).connecte()) {
      inject(Router).navigate(['/dashboard']);
    }
  }
}
