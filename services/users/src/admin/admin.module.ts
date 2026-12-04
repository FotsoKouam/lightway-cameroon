import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { NatureGuard } from '../common/guards/nature.guard';
import { JournalModule } from '../journal/journal.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [PassportModule, PrismaModule, JournalModule],
  controllers: [AdminController],
  providers: [AdminService, NatureGuard],
})
export class AdminModule {}
