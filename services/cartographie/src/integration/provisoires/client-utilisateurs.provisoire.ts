import { Injectable, Logger } from '@nestjs/common';
import { ClientUtilisateurs, EntreeJournal, ObjetConsentement } from '../utilisateurs/client-utilisateurs';

// PROVISOIRE (étape 6) : aucun appel au service users.
// - tout consentement est considéré comme accordé ;
// - le journal est écrit dans les logs du service.
// Remplacé à l'étape 7, quand le service users expose ses routes internes.
@Injectable()
export class ClientUtilisateursProvisoire extends ClientUtilisateurs {
  private readonly logger = new Logger('Journal (provisoire)');

  async consentementAccorde(compteId: number, objet: ObjetConsentement): Promise<boolean> {
    void [compteId, objet];
    return true;
  }

  async journaliser(entree: EntreeJournal): Promise<void> {
    this.logger.log(
      `${entree.typeAction} ${entree.typeCible}#${entree.idCible ?? '-'} par compte ${entree.auteurId ?? 'système'}` +
        (entree.detail ? ` : ${entree.detail}` : ''),
    );
  }
}
