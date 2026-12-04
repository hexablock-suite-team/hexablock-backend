import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { HealthController } from '../../src/shared/infrastructure/in';
import { CLOCK_PORT } from '../../src/shared/ports/out';
import { FixedClock } from '../_support/fakes/FixedClock';

describe('HealthController (HTTP + PostgreSQL 16 integration)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(new FixedClock(['2026-11-29T12:00:00.000Z']))
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('should_return_ok_status_and_supported_variants_when_controller_is_invoked_directly', () => {
    // Given
    const clock = new FixedClock(['2026-11-29T12:00:00.000Z']);
    const controller = new HealthController(clock);

    // When
    const response = controller.getHealth();

    // Then
    expect(response).toEqual({
      status: 'ok',
      service: 'hexablock-backend',
      supportedVariants: ['hexa_lines', 'hexa_fit', 'hexa_merge'],
      timestamp: '2026-11-29T12:00:00.000Z',
    });
  });

  it('should_respond_with_http_200_and_active_variants_when_get_api_health_is_called', async () => {
    // Given
    const httpServer = app.getHttpServer();

    // When
    const response = await request(httpServer).get('/api/health');

    // Then
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: 'ok',
      service: 'hexablock-backend',
      supportedVariants: ['hexa_lines', 'hexa_fit', 'hexa_merge'],
      timestamp: '2026-11-29T12:00:00.000Z',
    });
  });
});
