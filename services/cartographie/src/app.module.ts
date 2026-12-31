import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { CategoriesModule } from './categories/categories.module';
import { CommonModule } from './common/common.module';
import { FiltreExceptions } from './common/filters/filtre-exceptions.filter';
import { validerEnvironnement } from './config/environnement';
import { PrismaModule } from './db/prisma.module';
import { FavorisModule } from './favoris/favoris.module';
import { HorsligneModule } from './horsligne/horsligne.module';
import { IntegrationModule } from './integration/integration.module';
import { InterneModule } from './integration/interne/interne.module';
import { LieuxModule } from './lieux/lieux.module';
import { NavigationModule } from './navigation/navigation.module';
import { PointsModule } from './points/points.module';
import { DisponibiliteService } from './sante/disponibilite.service';
import { ReseauModule } from './reseau/reseau.module';
import { TrajetsModule } from './trajets/trajets.module';
import { ZonesModule } from './zones/zones.module';

@Module({
  imports: [
    // Refuse de démarrer si une variable manque ou est mal formée (voir config/environnement.ts)
    ConfigModule.forRoot({ isGlobal: true, validate: validerEnvironnement }),
    PrismaModule,
    CommonModule,
    // M9 : échanges avec l'extérieur (global, utilisé par les modules des deux devs)
    IntegrationModule,
    // M9 : routes internes et événements reçus des autres services
    InterneModule,
    // Dev 1
    ReseauModule,
    CategoriesModule,
    PointsModule,
    ZonesModule,
    // Dev 2
    LieuxModule,
    FavorisModule,
    TrajetsModule,
    NavigationModule,
    // Dev 2 (lot E, passé du Dev 1)
    HorsligneModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_FILTER, useClass: FiltreExceptions }, DisponibiliteService],
})
export class AppModule {}
