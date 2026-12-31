import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { CANAL_PAR_EVENEMENT, creerEvenement, EvenementLightWay, TypeEvenementPublie } from './evenements.types';
import { PublicateurEvenements } from './publicateur-evenements';

// Pauses entre deux essais de publication : 3 essais en tout, moins d'une seconde d'attente
export const PAUSES_ENTRE_ESSAIS_MS = [100, 500];
const DELAI_COMMANDE_MS = 500;

const patienter = (ms: number) => new Promise((resoudre) => setTimeout(resoudre, ms));

// Adaptateur Redis du port PublicateurEvenements : PUBLISH de l'enveloppe JSON sur le canal
// de l'événement (docs/evenements-carto.md).
// - Connexion dédiée, distincte de celle du cache.
// - Sans file d'attente hors ligne : Redis absent, chaque essai échoue tout de suite.
// - 3 essais, puis l'échec est journalisé ; publier() ne lève jamais d'erreur, l'opération de
//   l'administrateur réussit quand même (le service d'alerte se resynchronise au démarrage).
@Injectable()
export class RedisPublicateurEvenements extends PublicateurEvenements implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Événements Redis');
  private readonly client: Redis;

  constructor(
    config: ConfigService,
    private readonly pauses: number[] = PAUSES_ENTRE_ESSAIS_MS,
  ) {
    super();
    this.client = new Redis(config.get<string>('REDIS_URL') ?? 'redis://localhost:6379', {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      commandTimeout: DELAI_COMMANDE_MS,
      retryStrategy: (essai) => Math.min(essai * 500, 10_000),
    });
    // Les pannes sont déjà signalées par le cache Redis ; ici, seul l'échec d'une publication compte
    this.client.on('error', () => undefined);
  }

  async onModuleInit(): Promise<void> {
    // Le service démarre même sans Redis ; ioredis réessaiera en arrière-plan
    await this.client.connect().catch(() => undefined);
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }

  async publier<T>(type: TypeEvenementPublie, donnees: T): Promise<EvenementLightWay<T>> {
    const evenement = creerEvenement(type, donnees);
    const canal = CANAL_PAR_EVENEMENT[type];
    const message = JSON.stringify(evenement);

    for (let essai = 0; essai <= this.pauses.length; essai++) {
      try {
        const abonnes = await this.client.publish(canal, message);
        this.logger.debug(`[${canal}] ${type} ${evenement.id} → ${abonnes} abonné(s)`);
        return evenement;
      } catch (erreur) {
        if (essai === this.pauses.length) {
          this.logger.error(
            `[${canal}] ${type} ${evenement.id} non publié après ${essai + 1} essais (${(erreur as Error).message})`,
          );
        } else {
          await patienter(this.pauses[essai]);
        }
      }
    }
    return evenement;
  }
}
