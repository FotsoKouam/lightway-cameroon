import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PrismaService.name);

  // Tente d'ouvrir la connexion au démarrage. En cas d'échec, le service démarre quand même
  // (GET /health reste disponible) et Prisma se reconnectera à la première requête.
  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
    } catch (erreur) {
      this.logger.warn(`Base de données injoignable au démarrage : ${(erreur as Error).message.split('\n')[0]}`);
    }
  }

  // Ferme la connexion à l'arrêt de l'application
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
