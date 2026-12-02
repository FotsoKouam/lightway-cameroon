import { Module } from '@nestjs/common';
import { AccountsModule } from '../accounts/accounts.module';
import { AuthModule } from '../auth/auth.module';
import { JournalModule } from '../journal/journal.module';
import { AdminAccountsController } from './admin-accounts.controller';
import { AdminAccountsService } from './admin-accounts.service';

@Module({
  // AccountsModule : modification du profil ; AuthModule : révocation des sessions ; PrismaModule est global
  imports: [AccountsModule, AuthModule, JournalModule],
  controllers: [AdminAccountsController],
  providers: [AdminAccountsService],
  exports: [AdminAccountsService],
})
export class AdminModule {}
