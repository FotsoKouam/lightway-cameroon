import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Coordonnees } from '../../common/types/geo.types';
import { ItineraireIntrouvable, ServiceExterieurIndisponible } from '../erreurs-integration';
import {
  DemandeItineraire,
  EtapeItineraire,
  FournisseurItineraire,
  Itineraire,
  TypeManoeuvre,
} from './fournisseur-itineraire';
import { EtapeOsrm, ReponseRouteOsrm } from './osrm.types';

// OSRM accroche toujours une position à la route la plus proche, même à des centaines de km
// (point en mer, hors du Cameroun). Au-delà de cette distance, on considère qu'il n'y a pas
// d'itinéraire (« Destination hors de la zone couverte »).
export const DISTANCE_MAX_ACCROCHAGE_METRES = 1000;

// Tolérance accordée autour du cap du véhicule (paramètre bearings d'OSRM), en degrés
const TOLERANCE_CAP_DEGRES = 45;

// Délai maximal de la sonde de disponibilité
const DELAI_SONDE_MS = 2000;

// Codes OSRM signifiant « pas de chemin » (et non une panne)
const CODES_SANS_ITINERAIRE = ['NoRoute', 'NoSegment'];

// Convertit la direction d'une manœuvre OSRM en type de manœuvre de guidage
function manoeuvreSelonDirection(modifier: string | undefined): TypeManoeuvre {
  switch (modifier) {
    case 'uturn':
      return 'DEMI_TOUR';
    case 'sharp left':
    case 'left':
      return 'TOURNER_GAUCHE';
    case 'slight left':
      return 'SERRER_GAUCHE';
    case 'sharp right':
    case 'right':
      return 'TOURNER_DROITE';
    case 'slight right':
      return 'SERRER_DROITE';
    default:
      return 'TOUT_DROIT';
  }
}

// Convertit une manœuvre OSRM en type de manœuvre de guidage (TypeManoeuvre du contrat).
// Le péage n'est pas signalé par OSRM : il est ajouté par les trajets (M5) à partir des
// tronçons à péage du réseau routier.
export function convertirManoeuvre(type: string, modifier?: string): TypeManoeuvre {
  switch (type) {
    case 'depart':
      return 'DEPART';
    case 'arrive':
      return 'ARRIVEE';
    case 'roundabout':
    case 'rotary':
    case 'roundabout turn':
      return 'ROND_POINT';
    case 'exit roundabout':
    case 'exit rotary':
      return 'SORTIE_ROND_POINT';
    default:
      return manoeuvreSelonDirection(modifier);
  }
}

// Convertit une étape OSRM en étape d'itinéraire, indépendante du moteur
export function convertirEtape(etape: EtapeOsrm): EtapeItineraire {
  const typeManoeuvre = convertirManoeuvre(etape.maneuver.type, etape.maneuver.modifier);
  const [lng, lat] = etape.maneuver.location;
  const nomRoute = etape.name?.trim() || etape.ref?.trim() || null;
  const auRondPoint = typeManoeuvre === 'ROND_POINT' || typeManoeuvre === 'SORTIE_ROND_POINT';

  return {
    typeManoeuvre,
    position: { lat, lng },
    nomRoute,
    sortieRondPoint: auRondPoint ? (etape.maneuver.exit ?? null) : null,
    distanceMetres: Math.round(etape.distance),
    dureeSecondes: Math.round(etape.duration),
  };
}

// Construit l'URL de la requête OSRM « route » (profil voiture)
export function construireUrlOsrm(baseUrl: string, { depart, arrivee, capDepart }: DemandeItineraire): string {
  const point = (c: Coordonnees) => `${c.lng},${c.lat}`;
  const parametres = new URLSearchParams({ overview: 'full', geometries: 'geojson', steps: 'true' });
  if (capDepart !== undefined) {
    // Un cap par point : celui du départ, rien pour l'arrivée
    parametres.set('bearings', `${Math.round(capDepart) % 360},${TOLERANCE_CAP_DEGRES};`);
  }
  const base = baseUrl.replace(/\/+$/, '');
  return `${base}/route/v1/driving/${point(depart)};${point(arrivee)}?${parametres.toString()}`;
}

// Implémentation du port FournisseurItineraire avec un serveur OSRM (M9, étape 7)
@Injectable()
export class OsrmFournisseurItineraire extends FournisseurItineraire {
  private readonly logger = new Logger(OsrmFournisseurItineraire.name);
  private readonly baseUrl: string;
  private readonly delaiMs: number;

  constructor(config: ConfigService) {
    super();
    this.baseUrl = config.getOrThrow<string>('OSRM_URL');
    this.delaiMs = config.getOrThrow<number>('OSRM_DELAI_MS');
  }

  async calculerItineraire(demande: DemandeItineraire): Promise<Itineraire> {
    const reponse = await this.interroger(construireUrlOsrm(this.baseUrl, demande));

    if (CODES_SANS_ITINERAIRE.includes(reponse.code)) {
      throw new ItineraireIntrouvable();
    }
    const route = reponse.routes?.[0];
    if (reponse.code !== 'Ok' || !route) {
      // Requête refusée ou réponse inattendue : problème de notre côté ou du serveur
      this.logger.error(`Réponse OSRM inattendue : ${reponse.code} ${reponse.message ?? ''}`);
      throw new ServiceExterieurIndisponible('osrm', reponse);
    }
    // Points de passage dans l'ordre de la requête : 0 = départ, 1 = arrivée
    const [depart, arrivee] = reponse.waypoints ?? [];
    if (depart && depart.distance > DISTANCE_MAX_ACCROCHAGE_METRES) throw new ItineraireIntrouvable('depart');
    if (arrivee && arrivee.distance > DISTANCE_MAX_ACCROCHAGE_METRES) throw new ItineraireIntrouvable('arrivee');

    return {
      geometrie: { type: 'LineString', coordinates: route.geometry.coordinates },
      distanceMetres: Math.round(route.distance),
      dureeSecondes: Math.round(route.duration),
      etapes: route.legs.flatMap((troncon) => troncon.steps).map(convertirEtape),
    };
  }

  // Requête « nearest » sur Yaoundé : la plus légère, elle prouve que le graphe est chargé
  async estDisponible(): Promise<boolean> {
    try {
      const base = this.baseUrl.replace(/\/+$/, '');
      const reponse = await fetch(`${base}/nearest/v1/driving/11.5167,3.8667`, {
        signal: AbortSignal.timeout(Math.min(this.delaiMs, DELAI_SONDE_MS)),
      });
      return reponse.status === 200 && ((await reponse.json()) as { code?: string }).code === 'Ok';
    } catch {
      return false;
    }
  }

  // Appel HTTP avec délai d'attente ; toute panne devient ServiceExterieurIndisponible
  private async interroger(url: string): Promise<ReponseRouteOsrm> {
    try {
      const reponse = await fetch(url, { signal: AbortSignal.timeout(this.delaiMs) });
      // OSRM répond en JSON avec un « code », y compris pour ses erreurs (400)
      if (reponse.status >= 500) {
        throw new Error(`HTTP ${reponse.status}`);
      }
      return (await reponse.json()) as ReponseRouteOsrm;
    } catch (erreur) {
      this.logger.warn(`OSRM injoignable (${url}) : ${erreur instanceof Error ? erreur.message : erreur}`);
      throw new ServiceExterieurIndisponible('osrm', erreur);
    }
  }
}
