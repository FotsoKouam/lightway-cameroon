import { Component, computed, input } from '@angular/core';
import { NomIcone } from '../../models/nom-icone';
import { Icone } from '../icone/icone';

const ICONES: Record<'succes' | 'erreur' | 'info', NomIcone> = {
  succes: 'validation',
  erreur: 'alerte',
  info: 'info',
};

@Component({
  imports: [Icone],
  selector: 'app-message',
  styleUrl: './message.scss',
  templateUrl: './message.html',
})
export class Message {
  texte = input.required<string>();
  type = input<'succes' | 'erreur' | 'info'>('succes');
  icone = computed(() => ICONES[this.type()]);
}
