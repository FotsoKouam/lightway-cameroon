import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Coordonnees } from '../../common/types/geo.types';
import { ServiceExterieurIndisponible } from '../erreurs-integration';
import { DemandeGeocodage, Geocodeur, LieuGeocode } from './geocodeur';

// Règle d'usage du serveur public Nominatim : au plus 1 requête par seconde
// (https://operations.osmfoundation.org/policies/nominatim/)
export const INTERVALLE_MIN_MS = 1000;
// Demi-côté (en degrés, ~55 km) de la zone qui favorise les résultats proches de l'utilisateur
const DEMI_COTE_ZONE_DEGRES = 0.5;

// Extrait d'un résultat Nominatim au format jsonv2
export interface ResultatNominatim {
  osm_type?: 'node' | 'way' | 'relation';
  osm_id?: number;
  lat: string;
  lon: string;
  category?: string;
  type?: string;
  addresstype?: string;
  name?: string;
  display_name?: string;
  address?: Record<string, string>;
}

const PREFIXES_OSM: Record<string, string> = { node: 'N', way: 'W', relation: 'R' };

export function construireUrlNominatim(baseUrl: string, demande: DemandeGeocodage): string {
  const parametres = new URLSearchParams({
    q: demande.texte,
    format: 'jsonv2',
    countrycodes: 'cm',
    limit: String(demande.limite),
    addressdetails: '1',
    'accept-language': 'fr',
  });
  if (demande.proche) {
    // Zone de préférence (non exclusive : sans « bounded », les lieux hors zone restent possibles)
    const { lat, lng } = demande.proche;
    const d = DEMI_COTE_ZONE_DEGRES;
    parametres.set('viewbox', [lng - d, lat + d, lng + d, lat - d].map((v) => v.toFixed(5)).join(','));
  }
  return `${baseUrl.replace(/\/+$/, '')}/search?${parametres.toString()}`;
}

// Adresse lisible : « rue, quartier, ville » à partir des détails Nominatim
export function construireAdresse(adresse: Record<string, string> | undefined, nom: string): string | null {
  if (!adresse) return null;
  const morceaux = [
    adresse.road,
    adresse.suburb ?? adresse.quarter ?? adresse.neighbourhood,
    adresse.city ?? adresse.town ?? adresse.village ?? adresse.municipality ?? adresse.county,
  ].filter((morceau): morceau is string => !!morceau && morceau !== nom);
  const uniques = [...new Set(morceaux)];
  return uniques.length > 0 ? uniques.join(', ') : null;
}

// Résultat Nominatim → LieuGeocode ; null si inexploitable (sans identifiant OSM ni position)
export function convertirResultat(resultat: ResultatNominatim): LieuGeocode | null {
  const prefixe = resultat.osm_type ? PREFIXES_OSM[resultat.osm_type] : undefined;
  const lat = Number(resultat.lat);
  const lng = Number(resultat.lon);
  if (!prefixe || resultat.osm_id === undefined || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }
  const nom = resultat.name?.trim() || resultat.display_name?.split(',')[0]?.trim();
  if (!nom) return null;
  const position: Coordonnees = { lat, lng };
  return {
    idOsm: `${prefixe}${resultat.osm_id}`,
    nom,
    categorieOsm: resultat.category ?? '',
    typeOsm: resultat.type ?? '',
    typeAdresse: resultat.addresstype ?? null,
    position,
    adresse: construireAdresse(resultat.address, nom),
  };
}

// Implémentation du port Geocodeur avec Nominatim (M9, étape 9).
// Pour respecter la limite d'une requête par seconde sans faire attendre l'utilisateur,
// un appel trop rapproché du précédent est refusé (ServiceExterieurIndisponible) :
// la recherche de lieux renvoie alors seulement les résultats de la base.
@Injectable()
export class NominatimGeocodeur extends Geocodeur {
  private readonly logger = new Logger(NominatimGeocodeur.name);
  private readonly baseUrl: string;
  private readonly userAgent: string;
  private readonly delaiMs: number;
  private dernierAppel = 0;

  constructor(config: ConfigService) {
    super();
    this.baseUrl = config.getOrThrow<string>('NOMINATIM_URL');
    this.userAgent = config.getOrThrow<string>('NOMINATIM_USER_AGENT');
    this.delaiMs = config.getOrThrow<number>('NOMINATIM_DELAI_MS');
  }

  async rechercher(demande: DemandeGeocodage): Promise<LieuGeocode[]> {
    const maintenant = Date.now();
    if (maintenant - this.dernierAppel < INTERVALLE_MIN_MS) {
      throw new ServiceExterieurIndisponible('nominatim', 'limite de 1 requête par seconde');
    }
    this.dernierAppel = maintenant;

    const url = construireUrlNominatim(this.baseUrl, demande);
    let resultats: ResultatNominatim[];
    try {
      const reponse = await fetch(url, {
        headers: { 'User-Agent': this.userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(this.delaiMs),
      });
      if (!reponse.ok) {
        throw new Error(`HTTP ${reponse.status}`);
      }
      resultats = (await reponse.json()) as ResultatNominatim[];
    } catch (erreur) {
      this.logger.warn(`Nominatim injoignable : ${erreur instanceof Error ? erreur.message : erreur}`);
      throw new ServiceExterieurIndisponible('nominatim', erreur);
    }
    if (!Array.isArray(resultats)) {
      throw new ServiceExterieurIndisponible('nominatim', resultats);
    }
    return resultats.map(convertirResultat).filter((lieu): lieu is LieuGeocode => lieu !== null);
  }
}
