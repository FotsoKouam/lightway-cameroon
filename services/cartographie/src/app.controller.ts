import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { Response } from 'express';
import { CHEMINS_DISPONIBILITE, CHEMINS_SANTE } from './app.setup';
import { Disponibilite, DisponibiliteService } from './sante/disponibilite.service';

@Controller()
export class AppController {
  constructor(private readonly disponibilite: DisponibiliteService) {}

  // Sonde de vie : GET /api/carto/health (et /health, /api/health : voir CHEMINS_SANTE).
  // Ne dépend de rien : dit seulement que le processus répond.
  @Get(CHEMINS_SANTE)
  health() {
    return { status: 'ok' };
  }

  // Disponibilité : GET /health/ready (et /api/carto/health/ready).
  // 200 si la base répond (status ok ou degrade), 503 sinon.
  @Get(CHEMINS_DISPONIBILITE)
  async ready(@Res({ passthrough: true }) res: Response): Promise<Disponibilite> {
    const etat = await this.disponibilite.verifier();
    if (etat.status === 'indisponible') res.status(HttpStatus.SERVICE_UNAVAILABLE);
    return etat;
  }
}
