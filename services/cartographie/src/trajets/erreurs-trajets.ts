import { HttpStatus } from '@nestjs/common';
import { CodeErreur, ErreurApi } from '../common/erreurs';
import { ItineraireIntrouvable, ServiceExterieurIndisponible } from '../integration/erreurs-integration';

// Messages du contrat (docs/api-carto.md), partagés par la préparation et le recalcul
export const MESSAGES_TRAJETS = {
  trajetIntrouvable: 'Trajet introuvable.',
  syntheseAbsente: "Aucune synthèse n'a été calculée pour ce trajet.",
  destinationIntrouvable: 'Lieu de destination introuvable.',
  horsZone: 'Destination hors de la zone couverte',
  departHorsRoute: 'Aucune route connue à proximité de votre position',
  itineraireIndisponible: "Calcul d'itinéraire indisponible, réessayez",
  consentementRequis: 'Autorisez la collecte de votre position pour préparer un trajet.',
  consentementInverifiable: 'Impossible de vérifier votre consentement pour le moment, réessayez.',
} as const;

export const trajetIntrouvable = () =>
  new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, MESSAGES_TRAJETS.trajetIntrouvable);

// Erreur du calcul d'itinéraire → réponse HTTP : 404 sans chemin, 503 si OSRM est en panne.
// Toute autre erreur est renvoyée telle quelle (500).
export function traduireErreurItineraire(erreur: unknown): unknown {
  if (erreur instanceof ItineraireIntrouvable) {
    const message = erreur.cause === 'depart' ? MESSAGES_TRAJETS.departHorsRoute : MESSAGES_TRAJETS.horsZone;
    return new ErreurApi(HttpStatus.NOT_FOUND, CodeErreur.NOT_FOUND, message);
  }
  if (erreur instanceof ServiceExterieurIndisponible) {
    return new ErreurApi(HttpStatus.SERVICE_UNAVAILABLE, CodeErreur.SERVICE_UNAVAILABLE, MESSAGES_TRAJETS.itineraireIndisponible);
  }
  return erreur;
}
