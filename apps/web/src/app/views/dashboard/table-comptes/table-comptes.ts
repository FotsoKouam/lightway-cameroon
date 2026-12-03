import { Component, input, output } from '@angular/core';
import {
  ActionCompte,
  CompteResume,
  DemandeAction,
  FiltreComptes,
  StatutCompte,
} from '../../../models/compte-resume';
import { CouleurPastille } from '../../../models/couleur-pastille';
import { actionPour, couleurStatut } from '../../../utils/comptes';
import { Avatar } from '../../../components/avatar/avatar';
import { Bouton } from '../../../components/bouton/bouton';
import { ChampRecherche } from '../../../components/champ-recherche/champ-recherche';
import { Pagination } from '../../../components/pagination/pagination';
import { Pastille } from '../../../components/pastille/pastille';
import { PuceFiltre } from '../../../components/puce-filtre/puce-filtre';

@Component({
  selector: 'app-table-comptes',
  imports: [Avatar, Bouton, ChampRecherche, Pagination, Pastille, PuceFiltre],
  templateUrl: './table-comptes.html',
  styleUrl: './table-comptes.scss',
})
export class TableComptes {
  comptes = input.required<CompteResume[]>();
  recherche = input<string>('');
  filtre = input.required<FiltreComptes>();
  nbEnAttente = input.required<number>();
  nbBloques = input.required<number>();
  page = input.required<number>();
  pages = input.required<number[]>();
  intervalle = input<string>('');

  rechercher = output<string>();
  filtrer = output<FiltreComptes>();
  action = output<DemandeAction>();
  precedent = output<void>();
  suivant = output<void>();
  aller = output<number>();

  lireAction(compte: CompteResume): ActionCompte {
    return actionPour(compte);
  }

  lireCouleur(statut: StatutCompte): CouleurPastille {
    return couleurStatut(statut);
  }

  demander(compte: CompteResume) {
    this.action.emit({ compte: compte, type: actionPour(compte).type });
  }
}