import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  // Sonde de vie : GET /health (et /api/health, interrogé par le gateway)
  @Get(['health', 'api/health'])
  health() {
    return { status: 'ok' };
  }
}
