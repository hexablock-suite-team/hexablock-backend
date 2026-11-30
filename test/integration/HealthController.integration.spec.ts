import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { CLOCK_PORT } from '../../src/application';
import { AppModule } from '../../src/infrastructure/app.module';
import { configureApp } from '../../src/main';
import { FixedClock } from '../_support/fakes/FixedClock';

describe('HealthController (HTTP integration)', () => {
  let app: INestApplication;

  beforeEach(async () => {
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

  afterEach(async () => {
    await app.close();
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
