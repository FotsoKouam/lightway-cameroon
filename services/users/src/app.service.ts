import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  // Réponse de GET /api/health définie par le contrat
  health() {
    return { status: 'ok', service: 'users' };
  }
}
