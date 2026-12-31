import { INestApplication } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { attribuerIdRequete } from './common/id-requete';
import { creerPipeValidation } from './common/validation';

// Préfixe de toutes les routes du service : la passerelle transmet /api/carto/* tel quel.
// Ex. @Controller('points') → /api/carto/points
export const PREFIXE_ROUTES = 'api/carto';

// Chemins de santé déclarés en entier, donc exclus du préfixe :
// - api/carto/health : chemin officiel, joint via la passerelle ;
// - health : tests directs du service ;
// - api/health : interrogé par l'agrégat GET /api/health de la passerelle.
export const CHEMINS_SANTE = ['api/carto/health', 'health', 'api/health'];

// Disponibilité des dépendances (base, Redis, OSRM) : mêmes règles que les chemins de santé
export const CHEMINS_DISPONIBILITE = ['api/carto/health/ready', 'health/ready'];

// Routes internes (M9) : /api/internal/*, hors préfixe. La passerelle refuse ce chemin,
// elles ne sont joignables qu'entre services (voir integration/interne).
export const CHEMINS_INTERNES = ['api/internal/(.*)'];

// Taille maximale d'un corps JSON : les plus gros (préparation, recalcul) font moins de 200 octets.
// Au-delà : 413 VALIDATION_ERROR.
export const TAILLE_MAX_CORPS = '16kb';

// Configuration commune à main.ts et aux tests e2e
export function configurerApplication(app: INestApplication): void {
  // En premier : l'identifiant de requête figure aussi sur les réponses d'erreur
  app.use(attribuerIdRequete);

  const origins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim());
  app.enableCors({
    origin: origins,
    exposedHeaders: [
      'X-Request-Id',
      'Retry-After',
      // Téléchargement des paquets hors ligne
      'ETag',
      'Content-Range',
      'Content-Disposition',
      'X-Paquet-Type',
      'X-Paquet-Version',
    ],
  });
  (app as NestExpressApplication).useBodyParser('json', { limit: TAILLE_MAX_CORPS });

  app.setGlobalPrefix(PREFIXE_ROUTES, { exclude: [...CHEMINS_SANTE, ...CHEMINS_DISPONIBILITE, ...CHEMINS_INTERNES] });
  app.useGlobalPipes(creerPipeValidation());
}
