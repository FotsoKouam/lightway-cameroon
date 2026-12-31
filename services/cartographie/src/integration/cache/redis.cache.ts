import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { Cache } from './cache';

// Temps maximal accordé à une commande Redis : au-delà, on fait comme si la clé était absente
const DELAI_COMMANDE_MS = 500;

// Adaptateur Redis du port Cache.
// - Connexion à la demande (lazyConnect) et sans file d'attente hors ligne : si Redis est
//   absent, chaque commande échoue tout de suite au lieu de bloquer la requête HTTP.
// - Reconnexion automatique avec un délai croissant (plafonné à 10 s).
// - Toutes les erreurs sont avalées : le service fonctionne sans cache, en plus lent.
@Injectable()
export class RedisCache extends Cache implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('Cache Redis');
  private readonly client: Redis;
  private panneSignalee = false;

  constructor(config: ConfigService) {
    super();
    this.client = new Redis(config.get<string>('REDIS_URL') ?? 'redis://localhost:6379', {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      commandTimeout: DELAI_COMMANDE_MS,
      retryStrategy: (essai) => Math.min(essai * 500, 10_000),
    });
    // Sans ce gestionnaire, ioredis afficherait chaque échec de reconnexion
    this.client.on('error', (erreur: Error) => this.signalerPanne(erreur));
    this.client.on('ready', () => {
      if (this.panneSignalee) this.logger.log('Redis de nouveau disponible');
      this.panneSignalee = false;
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.client.connect();
    } catch (erreur) {
      // Le service démarre quand même ; ioredis réessaiera en arrière-plan
      this.signalerPanne(erreur as Error);
    }
  }

  async onModuleDestroy(): Promise<void> {
    this.client.disconnect();
  }

  async lire<T>(cle: string): Promise<T | null> {
    try {
      const brut = await this.client.get(cle);
      return brut === null ? null : (JSON.parse(brut) as T);
    } catch (erreur) {
      this.signalerPanne(erreur as Error);
      return null;
    }
  }

  async ecrire<T>(cle: string, valeur: T, ttlSecondes: number): Promise<void> {
    try {
      await this.client.set(cle, JSON.stringify(valeur), 'EX', Math.max(1, Math.round(ttlSecondes)));
    } catch (erreur) {
      this.signalerPanne(erreur as Error);
    }
  }

  async ajouterSiAbsente<T>(cle: string, valeur: T, ttlSecondes: number): Promise<boolean> {
    try {
      const reponse = await this.client.set(cle, JSON.stringify(valeur), 'EX', Math.max(1, Math.round(ttlSecondes)), 'NX');
      return reponse === 'OK';
    } catch (erreur) {
      this.signalerPanne(erreur as Error);
      return true;
    }
  }

  // SET NX EX crée le compteur avec sa durée (compatible avec toute version de Redis),
  // INCR l'augmente, TTL donne le temps restant ; les trois dans une seule transaction.
  async incrementer(cle: string, ttlSecondes: number): Promise<{ valeur: number; ttlRestant: number } | null> {
    try {
      const resultats = await this.client
        .multi()
        .set(cle, '0', 'EX', Math.max(1, Math.round(ttlSecondes)), 'NX')
        .incr(cle)
        .ttl(cle)
        .exec();
      if (!resultats || resultats.some(([erreur]) => erreur)) throw new Error('transaction Redis refusée');
      return { valeur: Number(resultats[1][1]), ttlRestant: Math.max(1, Number(resultats[2][1])) };
    } catch (erreur) {
      this.signalerPanne(erreur as Error);
      return null;
    }
  }

  async estDisponible(): Promise<boolean> {
    try {
      return (await this.client.ping()) === 'PONG';
    } catch {
      return false;
    }
  }

  async supprimer(cle: string): Promise<void> {
    try {
      await this.client.del(cle);
    } catch (erreur) {
      this.signalerPanne(erreur as Error);
    }
  }

  // Un seul avertissement par panne, pour ne pas inonder les journaux
  private signalerPanne(erreur: Error): void {
    if (this.panneSignalee) return;
    this.panneSignalee = true;
    this.logger.warn(`Redis indisponible, le service continue sans cache (${erreur.message})`);
  }
}
