import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configurerApplication } from './app.setup';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  configurerApplication(app);
  app.enableShutdownHooks();

  const port = process.env.PORT || 3002;
  await app.listen(port, '0.0.0.0');
}
bootstrap();
