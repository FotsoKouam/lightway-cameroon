import { Component, input, output } from '@angular/core';
import { ActionCompte, CompteResume, DemandeAction, FiltreComptes, StatutCompte } from '../../../models/compte-resume';
import { CouleurPastille } from '../../../models/couleur-pastille';
import { actionPour, couleurStatut } from '../../../utils/comptes';
import { formaterDate } from '../../../utils/formatage';
import { Avatar } from '../../../components/avatar/avatar';
import { Bouton } from '../../../components/bouton/bouton';
import { ChampRecherche } from '../../../components/champ-recherche/champ-recherche';
import { Icone } from '../../../components/icone/icone';
import { Pagination } from '../../../components/pagination/pagination';
import { Pastille } from '../../../components/pastille/pastille';
import { PuceFiltre } from '../../../components/puce-filtre/puce-filtre';

@Component({
  selector: 'app-table-comptes',
  imports: [Avatar, Bouton, ChampRecherche, Icone, Pagination, Pastille, PuceFiltre],
  templateUrl: './table-comptes.html',
  styleUrl: './table-comptes.scss',
})
export class TableComptes {
  comptes = input.required<CompteResume[]>();
  chargement = input<boolean>(false);
  recherche = input<string>('');
  filtre = input.required<FiltreComptes>();
  nbTotal = input<number>(0);
  nbEnAttente = input.required<number>();
  nbBloques = input.required<number>();
  page = input.required<number>();
  pages = input.required<number[]>();
  intervalle = input<string>('');

  rechercher = output<string>();
  filtrer = output<FiltreComptes>();
  action = output<DemandeAction>();
  ouvrir = output<CompteResume>();
  precedent = output<void>();
  suivant = output<void>();
  aller = output<number>();

  readonly lignesSquelette = [1, 2, 3, 4, 5];

  lireAction(compte: CompteResume): ActionCompte {
    return actionPour(compte);
  }

  lireCouleur(statut: StatutCompte): CouleurPastille {
    return couleurStatut(statut);
  }

  date(iso: string): string {
    return formaterDate(iso);
  }

  demander(compte: CompteResume) {
    this.action.emit({ compte, type: actionPour(compte).type });
  }
}
