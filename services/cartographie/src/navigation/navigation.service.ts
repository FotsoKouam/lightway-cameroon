import { Injectable } from '@nestjs/common';
import { StatutTrajet } from '@prisma/client';
import { FournisseurItineraire, Itineraire } from '../integration/itineraire/fournisseur-itineraire';
import { traduireErreurItineraire, trajetIntrouvable } from '../trajets/erreurs-trajets';
import { redigerInstructions } from '../trajets/redaction-instructions';
import { statutIncompatible } from '../trajets/statut-trajet';
import { ChangementStatut, TrajetsRepository } from '../trajets/trajets.repository';
import { TrajetsService } from '../trajets/trajets.service';
import { TrajetReponse } from '../trajets/trajets.types';
import { RecalculerTrajetDto } from './dto/recalculer-trajet.dto';
import { TerminerTrajetDto } from './dto/terminer-trajet.dto';

// Navigation (M6, CU08) : démarrage, recalcul après un écart, fin ou abandon.
// Le suivi position par position se fait sur le téléphone (décision d'équipe n° 3) :
// le serveur n'est appelé qu'à ces trois moments.
// Chaque changement de statut est conditionnel en base (« seulement si le statut est encore
// X ») : deux requêtes simultanées ne peuvent pas réussir toutes les deux.
@Injectable()
export class NavigationService {
  constructor(
    private readonly depot: TrajetsRepository,
    private readonly trajets: TrajetsService,
    private readonly itineraires: FournisseurItineraire,
  ) {}

  // POST /trajets/:id/demarrer : PREPARE → EN_COURS
  async demarrer(compteId: number, id: number): Promise<TrajetReponse> {
    await this.changerStatut(compteId, id, StatutTrajet.PREPARE, StatutTrajet.EN_COURS, { dateDebut: new Date() });
    return this.trajets.lire(compteId, id);
  }

  // PATCH /trajets/:id : EN_COURS → TERMINE ou ABANDONNE
  async terminer(compteId: number, id: number, demande: TerminerTrajetDto): Promise<TrajetReponse> {
    await this.changerStatut(compteId, id, StatutTrajet.EN_COURS, demande.statut, {
      dateFin: new Date(),
      distanceParcourueMetres: demande.distanceParcourueMetres ?? null,
    });
    return this.trajets.lire(compteId, id);
  }

  // POST /trajets/:id/recalcul : nouvel itinéraire depuis la position actuelle, vers la même
  // destination. La synthèse n'est pas recalculée (contrat).
  async recalculer(compteId: number, id: number, demande: RecalculerTrajetDto): Promise<TrajetReponse> {
    // Statut vérifié avant d'appeler OSRM : pas de calcul inutile pour un trajet terminé
    const trajet = await this.depot.trouver(compteId, id);
    if (!trajet) throw trajetIntrouvable();
    if (trajet.statut !== StatutTrajet.EN_COURS) throw statutIncompatible(trajet.statut, StatutTrajet.EN_COURS);

    const destination = await this.trajets.destination(trajet);
    let itineraire: Itineraire;
    try {
      itineraire = await this.itineraires.calculerItineraire({
        depart: { lat: demande.position.lat, lng: demande.position.lng },
        arrivee: destination.position,
        capDepart: demande.cap,
      });
    } catch (erreur) {
      throw traduireErreurItineraire(erreur);
    }

    const remplace = await this.depot.remplacerItineraire(compteId, id, {
      geometrie: itineraire.geometrie,
      distanceMetres: itineraire.distanceMetres,
      dureeEstimeeSecondes: itineraire.dureeSecondes,
      instructions: redigerInstructions(itineraire.etapes, destination.nom, { recalcul: true }),
    });
    // Terminé ou abandonné pendant le calcul
    if (!remplace) await this.expliquerRefus(compteId, id, StatutTrajet.EN_COURS);
    return this.trajets.lire(compteId, id);
  }

  private async changerStatut(
    compteId: number,
    id: number,
    de: StatutTrajet,
    vers: StatutTrajet,
    changements: ChangementStatut,
  ): Promise<void> {
    if (!(await this.depot.changerStatut(compteId, id, de, vers, changements))) {
      await this.expliquerRefus(compteId, id, de);
    }
  }

  // Le changement n'a rien modifié : 404 si le trajet n'existe pas pour ce compte, sinon 409
  private async expliquerRefus(compteId: number, id: number, attendu: StatutTrajet): Promise<never> {
    const actuel = await this.depot.trouverStatut(compteId, id);
    if (actuel === null) throw trajetIntrouvable();
    throw statutIncompatible(actuel, attendu);
  }
}
