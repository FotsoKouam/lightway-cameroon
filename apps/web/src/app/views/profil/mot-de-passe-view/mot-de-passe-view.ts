import { Component, computed, input, output, signal } from '@angular/core';
import { DonneesMotDePasse } from '../../../models/compte';
import { ErreursMotDePasse } from '../../../models/erreurs-mot-de-passe';
import { forceMotDePasse } from '../../../utils/validation';
import { Carte } from '../../../components/carte/carte';
import { ChampTexte } from '../../../components/champ-texte/champ-texte';
import { BarreForce } from '../../../components/barre-force/barre-force';
import { Bouton } from '../../../components/bouton/bouton';
import { LienRetour } from '../../../components/lien-retour/lien-retour';

@Component({
  selector: 'app-mot-de-passe-view',
  imports: [Carte, ChampTexte, BarreForce, Bouton, LienRetour],
  templateUrl: './mot-de-passe-view.html',
  styleUrl: './mot-de-passe-view.scss',
})
export class MotDePasseView {
  erreurs = input.required<ErreursMotDePasse>();
  enregistrement = input<boolean>(false);
  enregistrer = output<DonneesMotDePasse>();
  annuler = output<void>();
  retour = output<void>();

  ancien = signal('');
  nouveau = signal('');
  confirmation = signal('');
  force = computed(() => forceMotDePasse(this.nouveau()));

  valider(evenement?: Event) {
    evenement?.preventDefault();
    if (this.enregistrement()) return;
    this.enregistrer.emit({
      ancien: this.ancien(),
      nouveau: this.nouveau(),
      confirmation: this.confirmation(),
    });
  }
}