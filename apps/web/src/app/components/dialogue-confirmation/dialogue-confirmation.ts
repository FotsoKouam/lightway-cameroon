import { AfterViewInit, Component, ElementRef, HostListener, input, output, signal, viewChild } from '@angular/core';
import { Bouton } from '../bouton/bouton';

@Component({
  selector: 'app-dialogue-confirmation',
  imports: [Bouton],
  templateUrl: './dialogue-confirmation.html',
  styleUrl: './dialogue-confirmation.scss',
})
export class DialogueConfirmation implements AfterViewInit {
  titre = input.required<string>();
  message = input<string>('');
  libelleConfirmer = input<string>('Confirmer');
  danger = input<boolean>(false);
  // Affiche un champ « motif » facultatif (ex. blocage d'un compte)
  avecMotif = input<boolean>(false);
  enCours = input<boolean>(false);

  confirmer = output<string>();
  annuler = output<void>();

  motif = signal('');
  private readonly panneau = viewChild.required<ElementRef<HTMLElement>>('panneau');

  ngAfterViewInit() {
    this.panneau().nativeElement.focus();
  }

  @HostListener('document:keydown.escape')
  fermer() {
    if (!this.enCours()) {
      this.annuler.emit();
    }
  }
}
