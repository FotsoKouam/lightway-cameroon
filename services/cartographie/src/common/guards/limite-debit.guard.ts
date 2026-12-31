import { CanActivate, ExecutionContext, HttpStatus, Injectable, Logger, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Cache } from '../../integration/cache/cache';
import { CodeErreur, ErreurApi } from '../erreurs';

// Limites par compte, sur une fenêtre fixe. Elles protègent OSRM et surtout Nominatim
// (1 requête par seconde au plus : un abus ferait bannir l'adresse du service).
export const LIMITES_DEBIT = {
  // GET /lieux : un usager qui tape une adresse fait quelques recherches, pas une par seconde
  'recherche-lieux': { max: 30, fenetreSecondes: 60 },
  // POST /trajets : calcul OSRM complet et synthèse
  'preparation-trajet': { max: 10, fenetreSecondes: 60 },
  // POST /trajets/:id/recalcul : le mobile recalcule après 5 s hors du tracé, soit 12/min au plus
  'recalcul-trajet': { max: 20, fenetreSecondes: 60 },
  // GET /zones-horsligne/:id/paquet : quelques zones, et les reprises d'un téléchargement coupé
  'paquet-horsligne': { max: 30, fenetreSecondes: 60 },
} as const;

export type NomLimiteDebit = keyof typeof LIMITES_DEBIT;

const CLE_METADONNEE = 'limite-debit';

// À placer sur une route, avec LimiteDebitGuard après JwtAuthGuard (le compte doit être connu) :
//   @UseGuards(JwtAuthGuard, LimiteDebitGuard) puis @LimiteDebit('recherche-lieux')
export const LimiteDebit = (nom: NomLimiteDebit) => SetMetadata(CLE_METADONNEE, nom);

export const cleLimiteDebit = (nom: NomLimiteDebit, compteId: number) => `limite:v1:${nom}:${compteId}`;

// Au-delà de la limite : 429 TOO_MANY_REQUESTS avec retryAfterSeconds (et l'en-tête Retry-After).
// Compteurs dans Redis, partagés par toutes les instances du service. Redis en panne : la
// requête passe (la limitation n'est pas une raison de refuser le service).
@Injectable()
export class LimiteDebitGuard implements CanActivate {
  private readonly logger = new Logger('Limite de débit');

  constructor(
    private readonly reflector: Reflector,
    private readonly cache: Cache,
  ) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    const nom = this.reflector.get<NomLimiteDebit | undefined>(CLE_METADONNEE, contexte.getHandler());
    const compteId: number | undefined = contexte.switchToHttp().getRequest().user?.id;
    if (!nom || compteId === undefined) return true;

    const { max, fenetreSecondes } = LIMITES_DEBIT[nom];
    const compteur = await this.cache.incrementer(cleLimiteDebit(nom, compteId), fenetreSecondes);
    if (!compteur || compteur.valeur <= max) return true;

    if (compteur.valeur === max + 1) {
      this.logger.warn(`Compte ${compteId} : plus de ${max} requêtes « ${nom} » en ${fenetreSecondes} s`);
    }
    throw new ErreurApi(
      HttpStatus.TOO_MANY_REQUESTS,
      CodeErreur.TOO_MANY_REQUESTS,
      `Trop de requêtes. Réessayez dans ${compteur.ttlRestant} s.`,
      { retryAfterSeconds: compteur.ttlRestant },
    );
  }
}
