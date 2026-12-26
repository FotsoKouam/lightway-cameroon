import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { PageProfilViewmodel } from '../../viewmodels/page-profil-viewmodel';
import { AuthService } from '../../services/auth-service';
import { Avatar } from '../../components/avatar/avatar';
import { Icone } from '../../components/icone/icone';
import { NomIcone } from '../../models/nom-icone';

interface LienMenu {
  libelle: string;
  icone: NomIcone;
  lien?: string;
}

@Component({
  selector: 'app-layout-admin',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Avatar, Icone],
  templateUrl: './layout-admin.html',
  styleUrl: './layout-admin.scss',
})
export class LayoutAdmin {
  vm = inject(PageProfilViewmodel);
  private auth = inject(AuthService);
  private router = inject(Router);

  menuOuvert = signal(false);
  nom = computed(() => this.vm.compte()?.nom ?? '');

  readonly principal: LienMenu[] = [
    { libelle: 'Comptes', icone: 'utilisateurs', lien: '/dashboard' },
    { libelle: 'Journal des opérations', icone: 'document', lien: '/journal' },
  ];

  readonly bientot: LienMenu[] = [
    { libelle: 'Points routiers', icone: 'position' },
    { libelle: 'Événements', icone: 'alerte' },
    { libelle: 'Statistiques', icone: 'statistiques' },
  ];

  constructor() {
    this.vm.charger();
    this.router.events
      .pipe(
        filter((evenement) => evenement instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.menuOuvert.set(false));
  }

  seDeconnecter() {
    this.auth.seDeconnecter();
    this.router.navigate(['/connexion']);
  }
}
