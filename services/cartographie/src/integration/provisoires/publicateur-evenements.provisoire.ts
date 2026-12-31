import { Injectable, Logger } from '@nestjs/common';
import { CANAL_PAR_EVENEMENT, creerEvenement, EvenementLightWay, TypeEvenementPublie } from '../evenements/evenements.types';
import { PublicateurEvenements } from '../evenements/publicateur-evenements';

// Version de test : l'événement est construit au format définitif, mais écrit dans les logs
// au lieu d'être publié sur Redis (aucune connexion ouverte pendant les tests).
// Hors tests, c'est RedisPublicateurEvenements qui est branché.
@Injectable()
export class PublicateurEvenementsProvisoire extends PublicateurEvenements {
  private readonly logger = new Logger('Événements (sans Redis)');

  async publier<T>(type: TypeEvenementPublie, donnees: T): Promise<EvenementLightWay<T>> {
    const evenement = creerEvenement(type, donnees);
    this.logger.log(`[${CANAL_PAR_EVENEMENT[type]}] ${type} ${evenement.id}`);
    return evenement;
  }
}
