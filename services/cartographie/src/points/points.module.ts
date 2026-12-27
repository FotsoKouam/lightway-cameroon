import { Module } from '@nestjs/common';
import { PointsRepository } from './points.repository';

// Points routiers géolocalisés (CU12) — Dev 1
@Module({
  providers: [PointsRepository],
  exports: [PointsRepository],
})
export class PointsModule {}
