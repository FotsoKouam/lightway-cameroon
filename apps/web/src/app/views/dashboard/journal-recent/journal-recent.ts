import { Component, input, output } from '@angular/core';
import { CouleurPastille } from '../../../models/couleur-pastille';
import { NomIcone } from '../../../models/nom-icone';
import { OperationJournal, TypeOperation } from '../../../models/operation-journal';
import { couleurOperation, iconeOperation } from '../../../utils/journal';
import { Carte } from '../../../components/carte/carte';
import { PuceIcone } from '../../../components/puce-icone/puce-icone';

@Component({
  selector: 'app-journal-recent',
  imports: [Carte, PuceIcone],
  templateUrl: './journal-recent.html',
  styleUrl: './journal-recent.scss',
})
export class JournalRecent {
  operations = input.required<OperationJournal[]>();
  consulter = output<void>();

  icone(type: TypeOperation): NomIcone {
    return iconeOperation(type);
  }

  couleur(type: TypeOperation): CouleurPastille {
    return couleurOperation(type);
  }
}