import { Injectable } from '@nestjs/common';
import { distanceMetres as distanceVolOiseauMetres } from '../../common/geo';
import { DemandeItineraire, FournisseurItineraire, Itineraire } from '../itineraire/fournisseur-itineraire';

// Vitesse moyenne supposée de la ligne droite : 60 km/h
const VITESSE_METRES_PAR_SECONDE = 60_000 / 3600;

// PROVISOIRE (étape 6) : ligne droite du départ à l'arrivée, sans appel à OSRM.
// Permet de développer les trajets avant le vrai adaptateur OSRM (étape 7).
@Injectable()
export class FournisseurItineraireProvisoire extends FournisseurItineraire {
  async estDisponible(): Promise<boolean> {
    return true;
  }

  async calculerItineraire({ depart, arrivee }: DemandeItineraire): Promise<Itineraire> {
    const distanceMetres = Math.round(distanceVolOiseauMetres(depart, arrivee));
    const dureeSecondes = Math.round(distanceMetres / VITESSE_METRES_PAR_SECONDE);

    return {
      geometrie: {
        type: 'LineString',
        coordinates: [
          [depart.lng, depart.lat],
          [arrivee.lng, arrivee.lat],
        ],
      },
      distanceMetres,
      dureeSecondes,
      etapes: [
        {
          typeManoeuvre: 'DEPART',
          position: depart,
          nomRoute: null,
          sortieRondPoint: null,
          distanceMetres,
          dureeSecondes,
        },
        {
          typeManoeuvre: 'ARRIVEE',
          position: arrivee,
          nomRoute: null,
          sortieRondPoint: null,
          distanceMetres: 0,
          dureeSecondes: 0,
        },
      ],
    };
  }
}
