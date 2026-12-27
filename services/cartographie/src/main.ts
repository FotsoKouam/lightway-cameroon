import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { creerPipeValidation } from './common/validation';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const origins = (process.env.CORS_ORIGINS || 'http://localhost:3000').split(',').map((s) => s.trim());
  app.enableCors({ origin: origins });

  // Routes métier sous /api (comme users) ; /health reste à la racine
  app.setGlobalPrefix('api', { exclude: ['health', 'api/health'] });
  app.useGlobalPipes(creerPipeValidation());
  app.enableShutdownHooks();

  const port = process.env.PORT || 3002;
  await app.listen(port, '0.0.0.0');
}
bootstrap();
