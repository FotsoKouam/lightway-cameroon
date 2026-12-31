import { Module } from '@nestjs/common';
import { LieuxModule } from '../lieux/lieux.module';
import { PurgeTrajetsService } from './purge-trajets.service';
import { DonneesReseauSynthese, DonneesReseauSyntheseProvisoires } from './synthese/donnees-reseau-synthese';
import { SyntheseService } from './synthese/synthese.service';
import { TrajetsController } from './trajets.controller';
import { TrajetsRepository } from './trajets.repository';
import { TrajetsService } from './trajets.service';

// M5 — Trajets : préparation, synthèse, cycle de vie (Dev 2).
// Le dépôt et le service sont exportés pour la navigation (M6 : démarrer, recalculer, terminer).
@Module({
  imports: [LieuxModule],
  controllers: [TrajetsController],
  providers: [
    TrajetsService,
    TrajetsRepository,
    SyntheseService,
    PurgeTrajetsService,
    // Points routiers et zones dangereuses (Dev 1) : provisoire tant que ses tables n'existent
    // pas. Le Dev 1 remplace cette ligne par son implémentation de DonneesReseauSynthese.
    { provide: DonneesReseauSynthese, useClass: DonneesReseauSyntheseProvisoires },
  ],
  exports: [TrajetsRepository, TrajetsService],
})
export class TrajetsModule {}
