import { Component, inject } from '@angular/core';
import { NotificationsService, TypeNotification } from '../../services/notifications-service';
import { NomIcone } from '../../models/nom-icone';
import { Icone } from '../icone/icone';

const ICONES: Record<TypeNotification, NomIcone> = { succes: 'validation', erreur: 'alerte', info: 'info' };

@Component({
  selector: 'app-notifications',
  imports: [Icone],
  templateUrl: './notifications.html',
  styleUrl: './notifications.scss',
})
export class Notifications {
  service = inject(NotificationsService);

  icone(type: TypeNotification): NomIcone {
    return ICONES[type];
  }
}
