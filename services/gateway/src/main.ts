import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  // bodyParser: false — le proxy http-proxy-middleware doit lire le stream brut.
  // Avec le body-parser activé (défaut NestJS), le stream de la requête est consommé
  // avant que le proxy puisse le transmettre, ce qui fait bloquer le forwarding POST/PATCH.
  const app = await NestFactory.create(AppModule, { bodyParser: false });
  app.enableCors({
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:4200'],
  });
  await app.listen(process.env.PORT || 3000);
}
bootstrap();
