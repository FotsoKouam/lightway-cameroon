import { Component, input, output } from '@angular/core';
import { CouleurPastille } from '../../../models/couleur-pastille';
import { NomIcone } from '../../../models/nom-icone';
import { OperationJournal, TypeOperation } from '../../../models/operation-journal';
import { couleurOperation, iconeOperation } from '../../../utils/journal';
import { formaterDateRelative } from '../../../utils/formatage';
import { Carte } from '../../../components/carte/carte';
import { Icone } from '../../../components/icone/icone';
import { PuceIcone } from '../../../components/puce-icone/puce-icone';

@Component({
  selector: 'app-journal-recent',
  imports: [Carte, Icone, PuceIcone],
  templateUrl: './journal-recent.html',
  styleUrl: './journal-recent.scss',
})
export class JournalRecent {
  operations = input.required<OperationJournal[]>();
  chargement = input<boolean>(false);
  consulter = output<void>();

  readonly lignesSquelette = [1, 2, 3, 4];

  icone(type: TypeOperation): NomIcone {
    return iconeOperation(type);
  }

  couleur(type: TypeOperation): CouleurPastille {
    return couleurOperation(type);
  }

  quand(iso: string): string {
    return formaterDateRelative(iso);
  }
}
