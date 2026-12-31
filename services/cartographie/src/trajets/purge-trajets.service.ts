import { Injectable, Logger, OnApplicationBootstrap, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TrajetsRepository } from './trajets.repository';

// Durée de conservation d'un trajet (décision d'équipe : 12 mois après sa création)
export const CONSERVATION_MOIS = 12;
// Fréquence de la purge, et délai avant la première (laisse le service démarrer)
export const INTERVALLE_PURGE_MS = 6 * 60 * 60 * 1000;
export const DELAI_PREMIERE_PURGE_MS = 60 * 1000;
// Suppression par lots de 1000, au plus 100 lots par passage (100 000 trajets)
export const TAILLE_LOT = 1000;
const LOTS_MAX_PAR_PASSAGE = 100;

// Date limite : tout trajet créé avant est supprimé
export function dateLimiteConservation(maintenant: Date): Date {
  const limite = new Date(maintenant);
  limite.setUTCMonth(limite.getUTCMonth() - CONSERVATION_MOIS);
  return limite;
}

// Purge automatique des trajets de plus de 12 mois, avec leurs instructions et leur synthèse.
// Tourne dans le service lui-même, toutes les 6 heures : pas d'outil externe à configurer.
// Si le service est endormi (offre gratuite de Render), la purge a lieu au réveil.
// Sans risque si plusieurs instances tournent : supprimer deux fois ne fait rien de plus.
// Désactivée pendant les tests.
@Injectable()
export class PurgeTrajetsService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(PurgeTrajetsService.name);
  private minuteries: NodeJS.Timeout[] = [];

  constructor(
    private readonly depot: TrajetsRepository,
    private readonly config: ConfigService,
  ) {}

  onApplicationBootstrap(): void {
    if (this.config.get<string>('NODE_ENV') === 'test') return;
    // unref : les minuteries n'empêchent jamais le processus de s'arrêter
    this.minuteries.push(setTimeout(() => void this.purger(), DELAI_PREMIERE_PURGE_MS).unref());
    this.minuteries.push(setInterval(() => void this.purger(), INTERVALLE_PURGE_MS).unref());
  }

  onApplicationShutdown(): void {
    this.minuteries.forEach((minuterie) => clearTimeout(minuterie));
    this.minuteries = [];
  }

  // Un passage complet ; renvoie le nombre de trajets supprimés. Ne lève jamais d'erreur :
  // en cas de panne de la base, le passage suivant reprendra.
  async purger(maintenant = new Date()): Promise<number> {
    const limite = dateLimiteConservation(maintenant);
    let total = 0;
    try {
      for (let lot = 0; lot < LOTS_MAX_PAR_PASSAGE; lot++) {
        const supprimes = await this.depot.supprimerCreesAvant(limite, TAILLE_LOT);
        total += supprimes;
        if (supprimes < TAILLE_LOT) break;
      }
    } catch (erreur) {
      this.logger.warn(`Purge des trajets interrompue : ${erreur instanceof Error ? erreur.message : erreur}`);
    }
    if (total > 0) {
      this.logger.log(`${total} trajet(s) créé(s) avant le ${limite.toISOString()} supprimé(s)`);
    }
    return total;
  }
}
