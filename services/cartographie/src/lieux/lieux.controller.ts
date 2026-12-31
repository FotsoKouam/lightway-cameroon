import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { LimiteDebit, LimiteDebitGuard } from '../common/guards/limite-debit.guard';
import { RechercherLieuxDto } from './dto/rechercher-lieux.dto';
import { LieuReponse } from './lieux.types';
import { LieuxService } from './lieux.service';

// GET /api/carto/lieux (CU06) : voir docs/api-carto.md
@Controller('lieux')
@UseGuards(JwtAuthGuard, LimiteDebitGuard)
export class LieuxController {
  constructor(private readonly service: LieuxService) {}

  @Get()
  @LimiteDebit('recherche-lieux')
  async rechercher(@Query() demande: RechercherLieuxDto): Promise<{ resultats: LieuReponse[] }> {
    return { resultats: await this.service.rechercher(demande) };
  }
}
