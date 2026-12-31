import { Body, Controller, HttpCode, HttpStatus, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { CompteCourant } from '../common/decorators/compte-courant.decorator';
import { IdParamDto } from '../common/dto/id-param.dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { LimiteDebit, LimiteDebitGuard } from '../common/guards/limite-debit.guard';
import { CompteAuthentifie } from '../common/types/compte.types';
import { TrajetReponse } from '../trajets/trajets.types';
import { RecalculerTrajetDto } from './dto/recalculer-trajet.dto';
import { TerminerTrajetDto } from './dto/terminer-trajet.dto';
import { NavigationService } from './navigation.service';

// Cycle de vie d'un trajet pendant la navigation. Pas de ressource « navigation » séparée
// (décision d'équipe n° 2) : les routes sont sous /api/carto/trajets (docs/api-carto.md).
@Controller('trajets')
@UseGuards(JwtAuthGuard, LimiteDebitGuard)
export class NavigationController {
  constructor(private readonly service: NavigationService) {}

  // 200 Trajet EN_COURS ; 409 si le trajet n'est pas PREPARE
  @Post(':id/demarrer')
  @HttpCode(HttpStatus.OK)
  demarrer(@CompteCourant() compte: CompteAuthentifie, @Param() { id }: IdParamDto): Promise<TrajetReponse> {
    return this.service.demarrer(compte.id, id);
  }

  // 200 Trajet avec le nouvel itinéraire ; 409 si le trajet n'est pas EN_COURS
  @Post(':id/recalcul')
  @HttpCode(HttpStatus.OK)
  @LimiteDebit('recalcul-trajet')
  recalculer(
    @CompteCourant() compte: CompteAuthentifie,
    @Param() { id }: IdParamDto,
    @Body() demande: RecalculerTrajetDto,
  ): Promise<TrajetReponse> {
    return this.service.recalculer(compte.id, id, demande);
  }

  // 200 Trajet TERMINE ou ABANDONNE ; 409 si le trajet n'est pas EN_COURS
  @Patch(':id')
  terminer(
    @CompteCourant() compte: CompteAuthentifie,
    @Param() { id }: IdParamDto,
    @Body() demande: TerminerTrajetDto,
  ): Promise<TrajetReponse> {
    return this.service.terminer(compte.id, id, demande);
  }
}
