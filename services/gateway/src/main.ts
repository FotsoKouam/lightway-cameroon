import { existsSync } from 'node:fs';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

if (existsSync('.env')) {
  process.loadEnvFile('.env');
}

async function bootstrap() {
  // bodyParser: false — le proxy doit lire le flux brut de la requête.
  // Un body-parser le consommerait avant transmission et bloquerait les POST/PATCH.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.enableCors({
    origin: (process.env.CORS_ORIGINS || 'http://localhost:4200').split(',').map((origine) => origine.trim()),
    exposedHeaders: ['X-Request-Id', 'Retry-After'],
  });
  app.enableShutdownHooks();
  await app.listen(process.env.PORT || 3000, '0.0.0.0');
}
void bootstrap();
