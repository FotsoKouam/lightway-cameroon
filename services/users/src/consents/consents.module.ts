import { Module } from '@nestjs/common';
import { ConsentsController } from './consents.controller';
import { ConsentsService } from './consents.service';

@Module({
  // PrismaModule est global : aucun import nécessaire
  controllers: [ConsentsController],
  providers: [ConsentsService],
  // Réutilisé par la future route interne GET /internal/accounts/{idCompte}/consents/{objet}
  exports: [ConsentsService],
})
export class ConsentsModule {}
