import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { CategoriesModule } from './categories/categories.module';
import { CommonModule } from './common/common.module';
import { FiltreExceptions } from './common/filters/filtre-exceptions.filter';
import { PrismaModule } from './db/prisma.module';
import { FavorisModule } from './favoris/favoris.module';
import { HorsligneModule } from './horsligne/horsligne.module';
import { LieuxModule } from './lieux/lieux.module';
import { NavigationModule } from './navigation/navigation.module';
import { PointsModule } from './points/points.module';
import { ReseauModule } from './reseau/reseau.module';
import { TrajetsModule } from './trajets/trajets.module';
import { ZonesModule } from './zones/zones.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CommonModule,
    // Dev 1
    ReseauModule,
    CategoriesModule,
    PointsModule,
    ZonesModule,
    HorsligneModule,
    // Dev 2
    LieuxModule,
    FavorisModule,
    TrajetsModule,
    NavigationModule,
  ],
  controllers: [AppController],
  providers: [{ provide: APP_FILTER, useClass: FiltreExceptions }],
})
export class AppModule {}
