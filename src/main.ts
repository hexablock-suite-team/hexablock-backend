import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { HttpExceptionEnvelopeFilter } from './adapters';
import { CLOCK_PORT, IClock } from './application';
import { AppModule } from './infrastructure/app.module';

export function configureApp(app: INestApplication): void {
  const clock = app.get<IClock>(CLOCK_PORT);

  app.setGlobalPrefix('api');
  app.enableCors();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionEnvelopeFilter(clock));

  const swaggerConfig = new DocumentBuilder()
    .setTitle('HexaBlock Suite — Backend API')
    .setDescription(
      'Variant-agnostic REST API for HexaBlock Suite (hexa_lines, hexa_fit, hexa_merge).',
    )
    .setVersion('0.1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);
}

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  const port = process.env.PORT ? Number(process.env.PORT) : 3000;
  await app.listen(port);
}

if (require.main === module) {
  void bootstrap();
}
