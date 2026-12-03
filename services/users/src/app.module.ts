import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AccountsModule } from './accounts/accounts.module';
import { AdminModule } from './admin/admin.module';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { AuthModule } from './auth/auth.module';
import { ConsentsModule } from './consents/consents.module';
import { FiltreExceptions } from './common/filters/filtre-exceptions.filter';
import { JournalModule } from './journal/journal.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    JournalModule,
    AuthModule,
    AccountsModule,
    ConsentsModule,
    AdminModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_FILTER, useClass: FiltreExceptions }],
})
export class AppModule {}
