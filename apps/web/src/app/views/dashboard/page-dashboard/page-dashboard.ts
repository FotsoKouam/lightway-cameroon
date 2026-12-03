import { Component, inject } from '@angular/core';
import { DashboardViewmodel } from '../../../viewmodels/dashboard-viewmodel';
import { Bouton } from '../../../components/bouton/bouton';
import { Carte } from '../../../components/carte/carte';
import { CarteStatistique } from '../../../components/carte-statistique/carte-statistique';
import { Message } from '../../../components/message/message';
import { JournalRecent } from '../journal-recent/journal-recent';
import { TableComptes } from '../table-comptes/table-comptes';

@Component({
  selector: 'app-page-dashboard',
  imports: [Bouton, Carte, CarteStatistique, Message, JournalRecent, TableComptes],
  templateUrl: './page-dashboard.html',
  styleUrl: './page-dashboard.scss',
})
export class PageDashboard {
  vm = inject(DashboardViewmodel);
}