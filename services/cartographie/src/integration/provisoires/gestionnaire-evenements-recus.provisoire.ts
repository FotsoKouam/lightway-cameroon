import { Injectable, Logger } from '@nestjs/common';
import { GestionnaireEvenementsRecus } from '../evenements/gestionnaire-evenements-recus';
import { EvenementRecu } from '../evenements/lire-evenement';

// PROVISOIRE : l'événement est reçu et vérifié, mais seulement journalisé. Remplacé par
// l'implémentation du Dev 1 quand le contenu des événements sera fixé avec les émetteurs.
@Injectable()
export class GestionnaireEvenementsRecusProvisoire extends GestionnaireEvenementsRecus {
  private readonly logger = new Logger('Événements reçus (provisoire)');

  async dangerDurable(evenement: EvenementRecu): Promise<void> {
    this.journaliser(evenement);
  }

  async pointConfirme(evenement: EvenementRecu): Promise<void> {
    this.journaliser(evenement);
  }

  async zoneProposee(evenement: EvenementRecu): Promise<void> {
    this.journaliser(evenement);
  }

  private journaliser(evenement: EvenementRecu): void {
    this.logger.log(`${evenement.type} ${evenement.id} reçu de ${evenement.source}, traitement à brancher`);
  }
}
