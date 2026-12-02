import { Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { NatureCompte, ObjetConsentement } from '@prisma/client';
import { CompteConnecte } from '../common/decorators/compte-connecte.decorator';
import { Natures } from '../common/decorators/natures.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { NatureGuard } from '../common/guards/nature.guard';
import { ParseObjetConsentementPipe } from '../common/pipes/parse-objet-consentement.pipe';
import { CompteAuthentifie } from '../common/types/compte.types';
import { ConsentementApi, ConsentsService } from './consents.service';
import { ConsentementUpdateDto } from './dto/consentement-update.dto';

// Consentements : réservés aux natures UTILISATEUR et CONDUCTEUR (x-roles du contrat)
@Controller('accounts/me/consents')
@UseGuards(JwtAuthGuard, NatureGuard)
@Natures(NatureCompte.UTILISATEUR, NatureCompte.CONDUCTEUR)
export class ConsentsController {
  constructor(private readonly consents: ConsentsService) {}

  // GET /api/accounts/me/consents : voir ses consentements (listMyConsents)
  @Get()
  lister(@CompteConnecte() moi: CompteAuthentifie): Promise<{ items: ConsentementApi[] }> {
    return this.consents.lister(moi.id);
  }

  // PUT /api/accounts/me/consents/:objet : accorder ou retirer un consentement (setMyConsent)
  @Put(':objet')
  definir(
    @CompteConnecte() moi: CompteAuthentifie,
    @Param('objet', ParseObjetConsentementPipe) objet: ObjetConsentement,
    @Body() dto: ConsentementUpdateDto,
  ): Promise<ConsentementApi> {
    return this.consents.definir(moi.id, objet, dto);
  }
}
