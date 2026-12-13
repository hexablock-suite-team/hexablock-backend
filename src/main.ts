import { INestApplication, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { DomainExceptionFilter } from './shared/infrastructure/in';
import { CLOCK_PORT, IClock } from './shared/ports/out';

export function resolveCorsOrigin(raw: string | undefined): boolean | string[] {
  if (!raw) {
    return true;
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0 || trimmed === '*') {
    return true;
  }

  const origins = trimmed
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

  return origins.length > 0 ? origins : true;
}

export function configureApp(app: INestApplication): void {
  const clock = app.get<IClock>(CLOCK_PORT);

  app.setGlobalPrefix('api');
  app.enableCors({ origin: resolveCorsOrigin(process.env.CORS_ORIGIN) });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new DomainExceptionFilter(clock));

  const swaggerConfig = new DocumentBuilder()
    .setTitle('HexaBlock Suite - Backend API')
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
  await app.listen(port, '0.0.0.0');
}

if (require.main === module) {
  void bootstrap();
}
