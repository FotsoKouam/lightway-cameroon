import { Injectable, signal } from '@angular/core';

export type TypeNotification = 'succes' | 'erreur' | 'info';

export interface Notification {
  id: number;
  type: TypeNotification;
  texte: string;
}

const DUREE_AFFICHAGE_MS = 4500;

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private prochainId = 1;
  readonly liste = signal<Notification[]>([]);

  succes(texte: string): void {
    this.afficher('succes', texte);
  }

  erreur(texte: string): void {
    this.afficher('erreur', texte);
  }

  info(texte: string): void {
    this.afficher('info', texte);
  }

  fermer(id: number): void {
    this.liste.update((liste) => liste.filter((notification) => notification.id !== id));
  }

  private afficher(type: TypeNotification, texte: string): void {
    const id = this.prochainId++;
    this.liste.update((liste) => [...liste.slice(-2), { id, type, texte }]);
    setTimeout(() => this.fermer(id), DUREE_AFFICHAGE_MS);
  }
}
