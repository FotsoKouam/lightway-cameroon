import { Component, computed, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { PageProfilViewmodel } from '../../viewmodels/page-profil-viewmodel';
import { initiales } from '../../utils/formatage';
import { Icone } from '../../components/icone/icone';

@Component({
  selector: 'app-layout-admin',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icone],
  templateUrl: './layout-admin.html',
  styleUrl: './layout-admin.scss',
})
export class LayoutAdmin {
  vm = inject(PageProfilViewmodel);

  lettres = computed(() => {
    const compte = this.vm.compte();
    return compte === null ? '' : initiales(compte.nom);
  });
}