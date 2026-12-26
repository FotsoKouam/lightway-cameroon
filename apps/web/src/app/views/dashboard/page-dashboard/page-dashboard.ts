import { Component, computed, inject } from '@angular/core';
import { DashboardViewmodel } from '../../../viewmodels/dashboard-viewmodel';
import { Bouton } from '../../../components/bouton/bouton';
import { Carte } from '../../../components/carte/carte';
import { CarteStatistique } from '../../../components/carte-statistique/carte-statistique';
import { DialogueConfirmation } from '../../../components/dialogue-confirmation/dialogue-confirmation';
import { Message } from '../../../components/message/message';
import { JournalRecent } from '../journal-recent/journal-recent';
import { TableComptes } from '../table-comptes/table-comptes';

@Component({
  selector: 'app-page-dashboard',
  imports: [Bouton, Carte, CarteStatistique, DialogueConfirmation, Message, JournalRecent, TableComptes],
  templateUrl: './page-dashboard.html',
  styleUrl: './page-dashboard.scss',
})
export class PageDashboard {
  vm = inject(DashboardViewmodel);

  texteConfirmation = computed(() => {
    const demande = this.vm.confirmation();
    if (!demande) {
      return null;
    }
    const nom = demande.compte.nom;
    switch (demande.type) {
      case 'bloquer':
        return {
          titre: `Bloquer le compte de ${nom} ?`,
          message: 'Le titulaire ne pourra plus se connecter et ses sessions ouvertes seront refusées.',
          libelle: 'Bloquer',
          danger: true,
        };
      case 'valider':
        return {
          titre: `Valider le compte de ${nom} ?`,
          message: 'L’organisation pourra se connecter et utiliser la plateforme.',
          libelle: 'Valider',
          danger: false,
        };
      default:
        return {
          titre: `Débloquer le compte de ${nom} ?`,
          message: 'Le titulaire pourra de nouveau se connecter.',
          libelle: 'Débloquer',
          danger: false,
        };
    }
  });

  constructor() {
    this.vm.charger();
  }
}
