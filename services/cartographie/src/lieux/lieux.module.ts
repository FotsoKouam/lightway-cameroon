import { Module } from '@nestjs/common';
import { LieuxController } from './lieux.controller';
import { LieuxRepository } from './lieux.repository';
import { LieuxService } from './lieux.service';

// M4 — Recherche de lieux (Dev 2). Le dépôt est exporté pour les favoris et les trajets,
// qui lisent un lieu par son id.
@Module({
  controllers: [LieuxController],
  providers: [LieuxService, LieuxRepository],
  exports: [LieuxRepository],
})
export class LieuxModule {}
