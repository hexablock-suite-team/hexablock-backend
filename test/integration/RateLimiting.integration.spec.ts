import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { truncatePublicTables } from '../_support/truncate-tables';

describe('Global Rate Limiting Integration (Supertest + PostgreSQL 16)', () => {
  let app: INestApplication;
  const originalEnv: Record<string, string | undefined> = {};

  beforeAll(async () => {
    originalEnv.THROTTLE_TTL_MS = process.env.THROTTLE_TTL_MS;
    originalEnv.THROTTLE_LIMIT = process.env.THROTTLE_LIMIT;
    originalEnv.THROTTLE_AUTH_LIMIT = process.env.THROTTLE_AUTH_LIMIT;

    process.env.THROTTLE_TTL_MS = '60000';
    process.env.THROTTLE_LIMIT = '3';
    process.env.THROTTLE_AUTH_LIMIT = '2';

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(async () => {
    await truncatePublicTables(app);
  });

  afterAll(async () => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
    if (app) {
      await app.close();
    }
  });

  it('should_return_429_rate_limit_exceeded_envelope_when_auth_endpoint_exceeds_configured_limit', async () => {
    // Given
    const payload = { identifier: 'nobody@example.com', password: 'WrongPassword123!' };

    // When
    const first = await request(app.getHttpServer()).post('/api/v1/auth/login').send(payload);
    const second = await request(app.getHttpServer()).post('/api/v1/auth/login').send(payload);
    const third = await request(app.getHttpServer()).post('/api/v1/auth/login').send(payload);

    // Then
    expect(first.status).toBe(401);
    expect(second.status).toBe(401);
    expect(third.status).toBe(429);
    expect(third.body).toMatchObject({
      statusCode: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      message: expect.any(String),
      timestamp: expect.any(String),
      path: '/api/v1/auth/login',
    });
  });

  it('should_return_429_rate_limit_exceeded_envelope_when_global_endpoint_exceeds_configured_limit', async () => {
    // Given
    const server = app.getHttpServer();

    // When
    const responses = [];
    for (let i = 0; i < 4; i += 1) {
      responses.push(await request(server).get('/api/health'));
    }

    // Then
    expect(responses[0].status).toBe(200);
    expect(responses[1].status).toBe(200);
    expect(responses[2].status).toBe(200);
    expect(responses[3].status).toBe(429);
    expect(responses[3].body).toMatchObject({
      statusCode: 429,
      code: 'RATE_LIMIT_EXCEEDED',
      path: '/api/health',
    });
  });
});
