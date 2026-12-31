import { Injectable, Logger } from '@nestjs/common';
import { distanceMetres } from '../common/geo';
import { Coordonnees } from '../common/types/geo.types';
import { Cache } from '../integration/cache/cache';
import { ServiceExterieurIndisponible } from '../integration/erreurs-integration';
import { Geocodeur } from '../integration/geocodage/geocodeur';
import { RechercherLieuxDto } from './dto/rechercher-lieux.dto';
import { LieuxRepository } from './lieux.repository';
import { Lieu, LieuReponse, LieuTrouve } from './lieux.types';
import { importanceDepuisGeocodage, typeLieuDepuisGeocodage } from './type-lieu';

// En dessous de ce nombre de résultats pertinents en base, on complète avec Nominatim
export const MIN_RESULTATS_LOCAUX = 5;
// Pertinence (word_similarity) à partir de laquelle un résultat local est jugé pertinent
export const PERTINENCE_MIN = 0.6;
// Durée de vie en cache d'une réponse complète, et d'une réponse sans Nominatim (en panne
// ou limité à 1 requête/s) : plus courte, pour retenter Nominatim plus tôt
export const TTL_CACHE_SECONDES = 3600;
export const TTL_CACHE_DEGRADE_SECONDES = 300;
// Taille d'un secteur de cache : 0,05° ≈ 5,5 km au Cameroun
const TAILLE_SECTEUR_DEGRES = 0.05;

// Même normalisation que normaliser_texte() côté base : minuscules, sans accents, espaces réduits
export function normaliserTexte(texte: string): string {
  return texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ');
}

// Clé de cache : même texte, même secteur d'environ 5 km, même limite
export function cleCache(texte: string, limite: number, proche?: Coordonnees): string {
  const secteur = proche
    ? `${Math.floor(proche.lat / TAILLE_SECTEUR_DEGRES)}:${Math.floor(proche.lng / TAILLE_SECTEUR_DEGRES)}`
    : 'partout';
  return `lieux:recherche:v1:${normaliserTexte(texte)}:${secteur}:${limite}`;
}

// Ordre final, par pertinence décroissante. Un lieu trouvé par Nominatim compte au moins
// comme pertinent (Nominatim a pu le trouver par son adresse ou un autre nom). À égalité,
// l'ordre d'arrivée est gardé : résultats locaux (déjà triés par distance), puis Nominatim.
// Sans doublon, coupé à la limite.
export function fusionner(locaux: LieuTrouve[], geocodes: LieuTrouve[], limite: number): LieuTrouve[] {
  const vus = new Set<number>();
  return [
    ...locaux.map((lieu) => ({ lieu, score: lieu.pertinence })),
    ...geocodes.map((lieu) => ({ lieu, score: Math.max(lieu.pertinence, PERTINENCE_MIN) })),
  ]
    .filter(({ lieu }) => (vus.has(lieu.id) ? false : vus.add(lieu.id)))
    .sort((a, b) => b.score - a.score) // tri stable (ES2019)
    .slice(0, limite)
    .map(({ lieu }) => lieu);
}

function sansPertinence({ id, nom, type, position, adresse }: LieuTrouve): Lieu {
  return { id, nom, type, position, adresse };
}

// Recherche de lieux (M4, CU06) : base locale d'abord, Nominatim en complément, cache Redis.
// Ne renvoie jamais 503 : une panne de Nominatim ou de Redis laisse les résultats locaux.
@Injectable()
export class LieuxService {
  private readonly logger = new Logger(LieuxService.name);

  constructor(
    private readonly depot: LieuxRepository,
    private readonly geocodeur: Geocodeur,
    private readonly cache: Cache,
  ) {}

  async rechercher(demande: RechercherLieuxDto): Promise<LieuReponse[]> {
    const proche = demande.lat !== undefined && demande.lng !== undefined ? { lat: demande.lat, lng: demande.lng } : undefined;
    const cle = cleCache(demande.q, demande.limite, proche);

    const enCache = await this.cache.lire<Lieu[]>(cle);
    if (enCache) return this.avecDistance(enCache, proche);

    const locaux = await this.depot.rechercher(demande.q, demande.limite, proche);
    let resultats = locaux;
    let ttl = TTL_CACHE_SECONDES;

    // Avec limite=3, trois résultats pertinents suffisent
    const attendus = Math.min(MIN_RESULTATS_LOCAUX, demande.limite);
    if (locaux.filter((lieu) => lieu.pertinence >= PERTINENCE_MIN).length < attendus) {
      try {
        resultats = fusionner(locaux, await this.completerAvecNominatim(demande, proche), demande.limite);
      } catch (erreur) {
        if (!(erreur instanceof ServiceExterieurIndisponible)) throw erreur;
        this.logger.debug(`Recherche « ${demande.q} » sans Nominatim : ${String(erreur.origine ?? erreur.message)}`);
        ttl = TTL_CACHE_DEGRADE_SECONDES;
      }
    }

    const lieux = resultats.map(sansPertinence);
    await this.cache.ecrire(cle, lieux, ttl);
    return this.avecDistance(lieux, proche);
  }

  // Interroge Nominatim et enregistre les lieux trouvés, pour les recherches suivantes
  private async completerAvecNominatim(demande: RechercherLieuxDto, proche?: Coordonnees): Promise<LieuTrouve[]> {
    const geocodes = await this.geocodeur.rechercher({ texte: demande.q, proche, limite: demande.limite });
    return this.depot.enregistrerGeocodes(
      geocodes.map((lieu) => ({
        idOsm: lieu.idOsm,
        nom: lieu.nom,
        type: typeLieuDepuisGeocodage(lieu),
        position: lieu.position,
        adresse: lieu.adresse,
        importance: importanceDepuisGeocodage(lieu),
      })),
      demande.q,
    );
  }

  // La distance dépend de la position exacte de l'utilisateur : calculée à chaque requête
  private avecDistance(lieux: Lieu[], proche?: Coordonnees): LieuReponse[] {
    if (!proche) return lieux;
    return lieux.map((lieu) => ({ ...lieu, distanceMetres: Math.round(distanceMetres(proche, lieu.position)) }));
  }
}
