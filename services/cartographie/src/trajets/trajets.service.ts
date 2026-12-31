import { HttpStatus, Injectable } from '@nestjs/common';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { ServiceExterieurIndisponible } from '../integration/erreurs-integration';
import { FournisseurItineraire, Itineraire } from '../integration/itineraire/fournisseur-itineraire';
import { VerificateurConsentement } from '../integration/utilisateurs/verificateur-consentement';
import { LieuxRepository } from '../lieux/lieux.repository';
import { Lieu } from '../lieux/lieux.types';
import { PreparerTrajetDto } from './dto/preparer-trajet.dto';
import { MESSAGES_TRAJETS, traduireErreurItineraire, trajetIntrouvable } from './erreurs-trajets';
import { redigerInstructions } from './redaction-instructions';
import { ordonnerSynthese, SyntheseService } from './synthese/synthese.service';
import { TrajetsRepository } from './trajets.repository';
import { Synthese, TrajetEnregistre, TrajetReponse } from './trajets.types';

// Un trajet PREPARE vers la même destination, créé depuis moins de 10 s et parti à moins de
// 30 m, est considéré comme un envoi en double de la même demande
export const FENETRE_DOUBLON_MS = 10_000;
export const DISTANCE_DOUBLON_METRES = 30;

// Trajet en base + lieu de destination → objet Trajet du contrat.
// Liste explicite des champs : rien d'interne (compteId, capDepart…) ne peut fuiter.
export function versReponse(trajet: TrajetEnregistre, destination: Lieu): TrajetReponse {
  return {
    id: trajet.id,
    statut: trajet.statut,
    depart: trajet.depart,
    destination,
    distanceMetres: trajet.distanceMetres,
    dureeEstimeeSecondes: trajet.dureeEstimeeSecondes,
    geometrie: trajet.geometrie,
    instructions: trajet.instructions,
    synthese: trajet.synthese && ordonnerSynthese(trajet.synthese),
    nbRecalculs: trajet.nbRecalculs,
    distanceParcourueMetres: trajet.distanceParcourueMetres,
    dateCreation: trajet.dateCreation,
    dateDebut: trajet.dateDebut,
    dateFin: trajet.dateFin,
  };
}

// Préparation d'un trajet (M5, CU07)
@Injectable()
export class TrajetsService {
  // Préparations en cours, par demande (compte, destination, départ, cap)
  private readonly preparationsEnCours = new Map<string, Promise<TrajetReponse>>();

  constructor(
    private readonly depot: TrajetsRepository,
    private readonly lieux: LieuxRepository,
    private readonly itineraires: FournisseurItineraire,
    private readonly consentement: VerificateurConsentement,
    private readonly syntheses: SyntheseService,
  ) {}

  // Trajet complet du compte au format du contrat (404 s'il n'existe pas pour ce compte).
  // Utilisé aussi par la navigation (M6) après chaque changement.
  async lire(compteId: number, id: number): Promise<TrajetReponse> {
    const trajet = await this.depot.trouver(compteId, id);
    if (!trajet) throw trajetIntrouvable();
    return versReponse(trajet, await this.destination(trajet));
  }

  // Lieu de destination d'un trajet (la clé étrangère garantit qu'il existe)
  async destination(trajet: Pick<TrajetEnregistre, 'lieuDestinationId'>): Promise<Lieu> {
    const lieu = await this.lieux.trouverParId(trajet.lieuDestinationId);
    if (!lieu) throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, MESSAGES_TRAJETS.destinationIntrouvable);
    return lieu;
  }

  // GET /trajets/:id/synthese : celle calculée à la préparation, sans nouveau calcul
  async synthese(compteId: number, id: number): Promise<Synthese> {
    const synthese = await this.depot.trouverSynthese(compteId, id);
    if (synthese === undefined) throw trajetIntrouvable();
    // Seuls des trajets de développement antérieurs à la synthèse peuvent en être dépourvus
    if (synthese === null) {
      throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, MESSAGES_TRAJETS.syntheseAbsente);
    }
    return ordonnerSynthese(synthese);
  }

  // POST /trajets : consentement, destination, itinéraire, synthèse, instructions, enregistrement.
  // Envoi en double (bouton touché deux fois, nouvel essai du mobile après une coupure) :
  // - pendant la préparation, la même demande attend le résultat de la première ;
  // - ensuite, un trajet PREPARE identique créé depuis moins de 10 s est renvoyé tel quel.
  preparer(compteId: number, demande: PreparerTrajetDto): Promise<TrajetReponse> {
    const cle = [compteId, demande.idLieuDestination, demande.depart.lat, demande.depart.lng, demande.cap].join(':');
    const enCours = this.preparationsEnCours.get(cle);
    if (enCours) return enCours;

    const preparation = this.preparerSansDoublon(compteId, demande).finally(() => this.preparationsEnCours.delete(cle));
    this.preparationsEnCours.set(cle, preparation);
    return preparation;
  }

  private async preparerSansDoublon(compteId: number, demande: PreparerTrajetDto): Promise<TrajetReponse> {
    // Aucune position n'est traitée sans consentement
    await this.exigerConsentement(compteId);

    const destination = await this.lieux.trouverParId(demande.idLieuDestination);
    if (!destination) {
      throw new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, MESSAGES_TRAJETS.destinationIntrouvable);
    }

    const depart = { lat: demande.depart.lat, lng: demande.depart.lng };
    const doublon = await this.depot.trouverPrepareRecent(
      compteId,
      destination.id,
      depart,
      new Date(Date.now() - FENETRE_DOUBLON_MS),
      DISTANCE_DOUBLON_METRES,
    );
    if (doublon !== null) return this.lire(compteId, doublon);

    let itineraire: Itineraire;
    try {
      itineraire = await this.itineraires.calculerItineraire({ depart, arrivee: destination.position, capDepart: demande.cap });
    } catch (erreur) {
      throw traduireErreurItineraire(erreur);
    }

    // Calculée une fois ici, puis conservée telle quelle avec le trajet
    const synthese = await this.syntheses.calculer(itineraire);

    const id = await this.depot.creer({
      compteId,
      depart,
      capDepart: demande.cap ?? null,
      lieuDestinationId: destination.id,
      geometrie: itineraire.geometrie,
      distanceMetres: itineraire.distanceMetres,
      dureeEstimeeSecondes: itineraire.dureeSecondes,
      instructions: redigerInstructions(itineraire.etapes, destination.nom),
      synthese,
    });

    // Relecture : renvoie le tracé simplifié, tel que les autres routes le renverront
    const trajet = await this.depot.trouver(compteId, id);
    if (!trajet) throw trajetIntrouvable();
    return versReponse(trajet, destination);
  }

  // 403 CONSENTEMENT_REQUIS si refusé ; 503 si impossible à vérifier (users en panne, rien en cache)
  private async exigerConsentement(compteId: number): Promise<void> {
    let accorde: boolean;
    try {
      accorde = await this.consentement.estAccorde(compteId, 'COLLECTE_POSITION');
    } catch (erreur) {
      if (erreur instanceof ServiceExterieurIndisponible) {
        throw new ErreurApi(HttpStatus.SERVICE_UNAVAILABLE, CodeErreur.SERVICE_UNAVAILABLE, MESSAGES_TRAJETS.consentementInverifiable);
      }
      throw erreur;
    }
    if (!accorde) {
      throw new ErreurApi(HttpStatus.FORBIDDEN, CodeErreur.CONSENTEMENT_REQUIS, MESSAGES_TRAJETS.consentementRequis);
    }
  }
}
