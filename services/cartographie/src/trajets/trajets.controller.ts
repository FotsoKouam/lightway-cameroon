import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { CompteCourant } from '../common/decorators/compte-courant.decorator';
import { IdParamDto } from '../common/dto/id-param.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { LimiteDebit, LimiteDebitGuard } from '../common/guards/limite-debit.guard';
import { CompteAuthentifie } from '../common/types/compte.types';
import { PreparerTrajetDto } from './dto/preparer-trajet.dto';
import { TrajetsService } from './trajets.service';
import { Synthese, TrajetReponse } from './trajets.types';

// /api/carto/trajets : voir docs/api-carto.md
@Controller('trajets')
@UseGuards(JwtAuthGuard, LimiteDebitGuard)
export class TrajetsController {
  constructor(private readonly service: TrajetsService) {}

  // 201 Trajet (statut PREPARE, avec instructions et synthèse)
  @Post()
  @LimiteDebit('preparation-trajet')
  preparer(@CompteCourant() compte: CompteAuthentifie, @Body() demande: PreparerTrajetDto): Promise<TrajetReponse> {
    return this.service.preparer(compte.id, demande);
  }

  // 200 Synthese ; 404 si le trajet n'existe pas ou appartient à un autre compte
  @Get(':id/synthese')
  synthese(@CompteCourant() compte: CompteAuthentifie, @Param() { id }: IdParamDto): Promise<Synthese> {
    return this.service.synthese(compte.id, id);
  }
}
