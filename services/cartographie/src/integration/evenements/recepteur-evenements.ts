import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Cache } from '../cache/cache';
import { CANAUX_ECOUTES, TypeEvenementRecu } from './evenements.types';
import { GestionnaireEvenementsRecus } from './gestionnaire-evenements-recus';
import { EvenementRecu, lireEvenement } from './lire-evenement';

// Un identifiant d'événement traité est retenu 7 jours : un doublon reçu dans ce délai est ignoré
export const DUREE_MEMOIRE_IDEMPOTENCE_S = 7 * 24 * 3600;

export const cleIdempotence = (id: string) => `evenement-recu:v1:${id}`;

// Écoute les canaux Redis des événements reçus (docs/evenements-carto.md) et transmet chaque
// événement valide au gestionnaire, une seule fois par identifiant.
// - Connexion dédiée : une connexion abonnée ne peut plus envoyer d'autres commandes.
// - Redis absent au démarrage : le service démarre quand même, l'abonnement se fait dès que
//   Redis répond ; après une coupure, ioredis se réabonne seul.
// - Inactif pendant les tests (aucune connexion ouverte).
// Pub/sub ne conserve rien : un événement publié pendant que la cartographie est arrêtée est perdu.
@Injectable()
export class RecepteurEvenements implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Réception des événements');
  private client?: Redis;

  constructor(
    private readonly config: ConfigService,
    private readonly cache: Cache,
    private readonly gestionnaire: GestionnaireEvenementsRecus,
  ) {}

  onModuleInit(): void {
    if (this.config.get<string>('NODE_ENV') === 'test') return;

    this.client = new Redis(this.config.get<string>('REDIS_URL') ?? 'redis://localhost:6379', {
      lazyConnect: true,
      // L'abonnement attend que Redis réponde, aussi longtemps qu'il le faut
      maxRetriesPerRequest: null,
      retryStrategy: (essai) => Math.min(essai * 500, 10_000),
    });
    this.client.on('error', () => undefined);
    this.client.on('message', (canal: string, message: string) => void this.recevoir(canal, message));

    // Avec lazyConnect, cette première commande ouvre la connexion (sans bloquer le démarrage)
    this.client
      .subscribe(...CANAUX_ECOUTES)
      .then(() => this.logger.log(`Abonné à ${CANAUX_ECOUTES.join(', ')}`))
      .catch((erreur: Error) => this.logger.warn(`Abonnement impossible (${erreur.message})`));
  }

  async onModuleDestroy(): Promise<void> {
    this.client?.disconnect();
  }

  // Traite un message reçu. Ne lève jamais d'erreur.
  async recevoir(canal: string, message: string): Promise<void> {
    const lecture = lireEvenement(canal, message);
    if ('refus' in lecture) {
      this.logger.warn(`[${canal}] message ignoré : ${lecture.refus}`);
      return;
    }
    const { evenement } = lecture;
    const cle = cleIdempotence(evenement.id);

    if (!(await this.cache.ajouterSiAbsente(cle, evenement.type, DUREE_MEMOIRE_IDEMPOTENCE_S))) {
      this.logger.debug(`[${canal}] ${evenement.type} ${evenement.id} déjà traité, ignoré`);
      return;
    }
    try {
      await this.traiter(evenement);
    } catch (erreur) {
      // L'identifiant est libéré : si l'émetteur republie l'événement, il sera traité
      await this.cache.supprimer(cle);
      this.logger.error(`[${canal}] ${evenement.type} ${evenement.id} non traité (${(erreur as Error).message})`);
    }
  }

  private traiter(evenement: EvenementRecu): Promise<void> {
    const parType: Record<TypeEvenementRecu, (e: EvenementRecu) => Promise<void>> = {
      'evenement.danger-durable': (e) => this.gestionnaire.dangerDurable(e),
      'point-routier.confirme': (e) => this.gestionnaire.pointConfirme(e),
      'zone.proposee': (e) => this.gestionnaire.zoneProposee(e),
    };
    return parType[evenement.type](evenement);
  }
}
