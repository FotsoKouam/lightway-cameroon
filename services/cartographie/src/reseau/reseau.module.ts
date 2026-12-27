import { Module } from '@nestjs/common';
import { ReseauRepository } from './reseau.repository';

// Réseau routier (graphe de tronçons et nœuds) — Dev 1
@Module({
  providers: [ReseauRepository],
  exports: [ReseauRepository],
})
export class ReseauModule {}
