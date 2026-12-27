import { Controller, Get } from '@nestjs/common';
import { CHEMINS_SANTE } from './app.setup';

@Controller()
export class AppController {
  // Sonde de vie : GET /api/carto/health (et /health, /api/health : voir CHEMINS_SANTE)
  @Get(CHEMINS_SANTE)
  health() {
    return { status: 'ok' };
  }
}
