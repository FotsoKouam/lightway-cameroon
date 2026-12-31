import { Module } from '@nestjs/common';
import { TrajetsModule } from '../trajets/trajets.module';
import { NavigationController } from './navigation.controller';
import { NavigationService } from './navigation.service';

// M6 — Navigation (Dev 2) : démarrer, recalculer, terminer ou abandonner un trajet
@Module({
  imports: [TrajetsModule],
  controllers: [NavigationController],
  providers: [NavigationService],
})
export class NavigationModule {}
