import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JournalModule } from '../journal/journal.module';
import { AccountsController } from './accounts.controller';
import { AccountsService } from './accounts.service';

@Module({
  // AuthModule exporte SessionService (révocation des sessions) ; PrismaModule est global
  imports: [AuthModule, JournalModule],
  controllers: [AccountsController],
  providers: [AccountsService],
  // Réutilisé par AdminModule pour modifier le profil d'un autre compte
  exports: [AccountsService],
})
export class AccountsModule {}
