import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  // Ouvre la connexion à la base au démarrage de l'application
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  // Ferme la connexion à l'arrêt de l'application
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
