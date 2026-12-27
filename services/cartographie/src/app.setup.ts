import { INestApplication } from '@nestjs/common';
import { creerPipeValidation } from './common/validation';

// Préfixe de toutes les routes du service : la passerelle transmet /api/carto/* tel quel.
// Ex. @Controller('points') → /api/carto/points
export const PREFIXE_ROUTES = 'api/carto';

// Chemins de santé déclarés en entier, donc exclus du préfixe :
// - api/carto/health : chemin officiel, joint via la passerelle ;
// - health : tests directs du service ;
// - api/health : interrogé par l'agrégat GET /api/health de la passerelle.
export const CHEMINS_SANTE = ['api/carto/health', 'health', 'api/health'];

// Configuration commune à main.ts et aux tests e2e
export function configurerApplication(app: INestApplication): void {
  const origins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim());
  app.enableCors({ origin: origins });

  app.setGlobalPrefix(PREFIXE_ROUTES, { exclude: CHEMINS_SANTE });
  app.useGlobalPipes(creerPipeValidation());
}
