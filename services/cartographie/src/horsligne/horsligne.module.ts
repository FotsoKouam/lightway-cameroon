import { Module } from '@nestjs/common';
import { InterneModule } from '../integration/interne/interne.module';
import { GenerateurPaquetsService } from './generateur-paquets.service';
import { HorsligneController } from './horsligne.controller';
import { HorsligneRepository } from './horsligne.repository';
import { HorsligneService } from './horsligne.service';

// Lot E — Paquets de données pour l'usage hors ligne (CU09). Dev 2 (passé du Dev 1, décision
// d'équipe). Les points routiers et zones dangereuses du Dev 1 sont lus par le port
// DonneesInternes, le même que celui des routes internes.
@Module({
  imports: [InterneModule],
  controllers: [HorsligneController],
  providers: [HorsligneRepository, HorsligneService, GenerateurPaquetsService],
})
export class HorsligneModule {}
