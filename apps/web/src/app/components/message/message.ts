import { Component, input } from '@angular/core';

@Component({
  imports: [],
  selector: 'app-message',
  styleUrl: './message.scss',
  templateUrl: './message.html',
})
export class Message {
  texte = input.required<string>();
  type = input<'succes' | 'erreur'>('succes');
}