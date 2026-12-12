import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';

interface OpenApiDocument {
  openapi: string;
  paths: Record<string, Record<string, { responses?: Record<string, unknown> }>>;
  components: {
    securitySchemes?: Record<string, { type?: string; scheme?: string; bearerFormat?: string }>;
    schemas?: Record<string, unknown>;
  };
}

describe('OpenAPI /api/docs Specification Verification (RF-014, PostgreSQL 16)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('should_expose_all_endpoints_bearer_auth_and_dto_schemas_when_openapi_json_is_fetched', async () => {
    // Given
    const httpServer = app.getHttpServer();

    // When
    const docsJsonRes = await request(httpServer).get('/api/docs-json');
    const docsHtmlRes = await request(httpServer).get('/api/docs');

    // Then
    expect(docsJsonRes.status).toBe(200);
    expect([200, 301]).toContain(docsHtmlRes.status);

    const doc = docsJsonRes.body as OpenApiDocument;
    expect(doc.openapi).toMatch(/^3\./);

    const expectedPaths: Array<[string, string[]]> = [
      ['/api/health', ['get']],
      ['/api/v1/auth/register', ['post']],
      ['/api/v1/auth/login', ['post']],
      ['/api/v1/auth/logout', ['post']],
      ['/api/v1/auth/me', ['get']],
      ['/api/v1/progress', ['get']],
      ['/api/v1/progress/{gameId}', ['put']],
      ['/api/v1/leaderboard', ['get']],
      ['/api/v1/levels', ['get', 'post']],
      ['/api/v1/levels/{gameId}/{levelNumber}', ['put']],
    ];

    for (const [routePath, methods] of expectedPaths) {
      expect(doc.paths).toHaveProperty(routePath);
      for (const method of methods) {
        expect(doc.paths[routePath]).toHaveProperty(method);
      }
    }

    expect(doc.components.securitySchemes?.bearer).toMatchObject({
      type: 'http',
      scheme: 'bearer',
    });

    const schemas = doc.components.schemas ?? {};
    for (const dtoName of [
      'RegisterRequestDto',
      'LoginRequestDto',
      'AuthSessionResponseDto',
      'AuthenticatedUserDto',
      'LogoutResponseDto',
      'SyncProgressRequestDto',
      'GetPlayerProgressResponseDto',
      'PlayerProgressResponseDto',
      'GetLeaderboardResponseDto',
      'LeaderboardEntryResponseDto',
      'PublishLevelDto',
      'UpdateLevelDto',
      'LevelDefinitionResponseDto',
      'ErrorEnvelopeDto',
    ]) {
      expect(schemas).toHaveProperty(dtoName);
    }

    expect(doc.paths['/api/v1/auth/register'].post.responses).toHaveProperty('409');
    expect(doc.paths['/api/v1/progress/{gameId}'].put.responses).toHaveProperty('400');
    expect(doc.paths['/api/v1/levels'].post.responses).toHaveProperty('403');
  });

  it('should_document_par_seconds_level_id_solution_and_409_when_level_write_docs_are_fetched', async () => {
    // Given
    const httpServer = app.getHttpServer();

    // When
    const docsJsonRes = await request(httpServer).get('/api/docs-json');
    const doc = docsJsonRes.body as OpenApiDocument;

    // Then
    const schemas = (doc.components.schemas ?? {}) as Record<
      string,
      { properties?: Record<string, { description?: string; example?: Record<string, unknown> }> }
    >;
    for (const dtoName of ['PublishLevelDto', 'UpdateLevelDto', 'LevelDefinitionResponseDto']) {
      const config = schemas[dtoName]?.properties?.config;
      expect(config?.example).toMatchObject({
        parMoves: expect.any(Number),
        parSeconds: expect.any(Number),
        levelId: expect.any(String),
        solution: expect.any(Array),
      });
      expect(config?.example).not.toHaveProperty('order');
      expect(config?.description).toMatch(/parSeconds/);
      expect(config?.description).toMatch(/levelId/);
    }
    expect(doc.paths['/api/v1/levels'].post.responses).toHaveProperty('409');
    expect(doc.paths['/api/v1/levels/{gameId}/{levelNumber}'].put.responses).toHaveProperty('409');
  });
});
