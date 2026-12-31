import { Module } from '@nestjs/common';
import { LieuxModule } from '../lieux/lieux.module';
import { FavorisController } from './favoris.controller';
import { FavorisRepository } from './favoris.repository';
import { FavorisService } from './favoris.service';

// M4 — Lieux favoris des utilisateurs (Dev 2)
@Module({
  imports: [LieuxModule],
  controllers: [FavorisController],
  providers: [FavorisService, FavorisRepository],
})
export class FavorisModule {}
