import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JournalModule } from '../journal/journal.module';
import { PrismaModule } from '../prisma/prisma.module';
import { ProfilController } from './profil.controller';
import { ProfilService } from './profil.service';

@Module({
  imports: [PassportModule, PrismaModule, JournalModule],
  controllers: [ProfilController],
  providers: [ProfilService],
})
export class ProfilModule {}
