import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AdminModule } from './admin/admin.module';
import { AuthModule } from './auth/auth.module';
import { FiltreExceptions } from './common/filters/filtre-exceptions.filter';
import { JournalModule } from './journal/journal.module';
import { PrismaModule } from './prisma/prisma.module';
import { ProfilModule } from './profil/profil.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    JournalModule,
    AuthModule,
    ProfilModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_FILTER, useClass: FiltreExceptions }],
})
export class AppModule {}
