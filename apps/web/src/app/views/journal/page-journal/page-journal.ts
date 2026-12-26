import { Component, computed, inject, signal } from '@angular/core';
import { OperationJournal, TypeOperation } from '../../../models/operation-journal';
import { ComptesService } from '../../../services/comptes-service';
import { couleurOperation, iconeOperation } from '../../../utils/journal';
import { messageErreur } from '../../../utils/erreurs';
import { formaterDateRelative } from '../../../utils/formatage';
import { Bouton } from '../../../components/bouton/bouton';
import { Carte } from '../../../components/carte/carte';
import { Message } from '../../../components/message/message';
import { PuceFiltre } from '../../../components/puce-filtre/puce-filtre';
import { PuceIcone } from '../../../components/puce-icone/puce-icone';

type FiltreJournal = 'tous' | TypeOperation;

const FORMAT_COMPLET = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full', timeStyle: 'short' });

@Component({
  selector: 'app-page-journal',
  imports: [Bouton, Carte, Message, PuceFiltre, PuceIcone],
  templateUrl: './page-journal.html',
  styleUrl: './page-journal.scss',
})
export class PageJournal {
  private comptesService = inject(ComptesService);

  operations = signal<OperationJournal[]>([]);
  chargement = signal(true);
  erreur = signal('');
  filtre = signal<FiltreJournal>('tous');

  readonly filtres: { valeur: FiltreJournal; libelle: string }[] = [
    { valeur: 'tous', libelle: 'Toutes' },
    { valeur: 'creation', libelle: 'Créations' },
    { valeur: 'droits', libelle: 'Validations et modifications' },
    { valeur: 'blocage', libelle: 'Blocages' },
    { valeur: 'verrouillage', libelle: 'Verrouillages' },
    { valeur: 'connexion', libelle: 'Connexions admin' },
  ];
  readonly lignesSquelette = [1, 2, 3, 4, 5, 6];

  affichees = computed(() =>
    this.filtre() === 'tous' ? this.operations() : this.operations().filter((o) => o.type === this.filtre()),
  );

  constructor() {
    this.charger();
  }

  charger() {
    this.chargement.set(true);
    this.erreur.set('');
    this.comptesService.lireJournal(200).subscribe({
      next: (operations) => {
        this.operations.set(operations);
        this.chargement.set(false);
      },
      error: (erreur: unknown) => {
        this.chargement.set(false);
        this.erreur.set(messageErreur(erreur, 'Impossible de charger le journal.'));
      },
    });
  }

  compter(filtre: FiltreJournal): number {
    return filtre === 'tous' ? this.operations().length : this.operations().filter((o) => o.type === filtre).length;
  }

  icone = iconeOperation;
  couleur = couleurOperation;
  quand = (iso: string) => formaterDateRelative(iso);
  dateComplete = (iso: string) => FORMAT_COMPLET.format(new Date(iso));
}
