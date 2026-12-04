import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { ProgressMapper } from '../../src/modules/progress/infrastructure/out';
import { CLOCK_PORT } from '../../src/shared/ports/out';
import { FixedClock } from '../_support/fakes/FixedClock';
import { ProgressMother } from '../_support/mothers/ProgressMother';
import { truncatePublicTables } from '../_support/truncate-tables';

describe('Progress HTTP Endpoints & PostgreSQL 16 Persistence (Seam 2)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(
        new FixedClock([
          '2026-11-29T12:00:00.000Z',
          '2026-11-29T12:00:01.000Z',
          '2026-11-29T12:00:02.000Z',
          '2026-11-29T12:00:03.000Z',
          '2026-11-29T12:00:04.000Z',
          '2026-11-29T12:00:05.000Z',
        ]),
      )
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncatePublicTables(app);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  async function registerAndGetToken(
    username = 'progress_player',
    email = 'progress@example.com',
  ): Promise<{ token: string; userId: string }> {
    const res = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username,
      email,
      password: 'StrongPassword123!',
    });
    expect(res.status).toBe(201);
    return {
      token: res.body.accessToken as string,
      userId: res.body.user.id as string,
    };
  }

  it('should_round_trip_progress_domain_aggregate_through_mapper_when_persisting', () => {
    // Given
    const original = ProgressMother.hexaFit({
      levelRecords: [
        {
          levelNumber: 1,
          stars: 3,
          bestScore: 450,
          fewestMoves: 9,
          shortestTimeMs: 11200,
        },
        {
          levelNumber: 2,
          stars: 2,
          bestScore: 300,
          fewestMoves: null,
          shortestTimeMs: null,
        },
      ],
    });

    // When
    const { progressRow, levelRecordRows } = ProgressMapper.toPersistence(original);
    const rehydrated = ProgressMapper.toDomain(progressRow, levelRecordRows);

    // Then
    expect(rehydrated.userId.value).toBe(original.userId.value);
    expect(rehydrated.gameId.value).toBe('hexa_fit');
    expect(rehydrated.bestScore.value).toBe(750);
    expect(rehydrated.levelRecords).toHaveLength(2);
    expect(rehydrated.levelRecords[0].fewestMoves).toBe(9);
    expect(rehydrated.levelRecords[1].fewestMoves).toBeNull();
  });

  it('should_require_jwt_authentication_when_accessing_progress_endpoints', async () => {
    // Given: unauthenticated client

    // When
    const putRes = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .send({ bestScore: 100 });
    const getRes = await request(app.getHttpServer()).get('/api/v1/progress');

    // Then
    expect(putRes.status).toBe(401);
    expect(putRes.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
    expect(getRes.status).toBe(401);
    expect(getRes.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
  });

  it('should_sync_endless_progress_monotonically_and_reject_invalid_operations_when_authenticated', async () => {
    // Given
    const { token } = await registerAndGetToken();

    // When
    const first = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${token}`)
      .send({ bestScore: 500 });

    const lower = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${token}`)
      .send({ bestScore: 250 });

    const invalidLevels = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_merge')
      .set('Authorization', `Bearer ${token}`)
      .send({
        bestScore: 300,
        levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 300 }],
      });

    const unknownVariant = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_sort')
      .set('Authorization', `Bearer ${token}`)
      .send({ bestScore: 100 });

    // Then
    expect(first.status).toBe(200);
    expect(first.body.bestScore).toBe(500);
    expect(first.body.achievedAt).toBeTruthy();

    expect(lower.status).toBe(200);
    expect(lower.body.bestScore).toBe(500);
    expect(lower.body.achievedAt).toBe(first.body.achievedAt);

    expect(invalidLevels.status).toBe(400);
    expect(invalidLevels.body.code).toBe('UNSUPPORTED_VARIANT_OPERATION');

    expect(unknownVariant.status).toBe(400);
    expect(unknownVariant.body.code).toBe('UNSUPPORTED_GAME_ID');
  });

  it('should_merge_hexa_fit_levels_and_hydrate_zero_states_for_unsynced_variants_when_queried', async () => {
    // Given
    const { token } = await registerAndGetToken();

    // When
    const syncRes = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_fit')
      .set('Authorization', `Bearer ${token}`)
      .send({
        levelRecords: [
          { levelNumber: 1, stars: 3, bestScore: 400, fewestMoves: 10, shortestTimeMs: 15000 },
        ],
      });

    const hydrateAll = await request(app.getHttpServer())
      .get('/api/v1/progress')
      .set('Authorization', `Bearer ${token}`);

    const hydrateInvalid = await request(app.getHttpServer())
      .get('/api/v1/progress?gameId=hexa_sort')
      .set('Authorization', `Bearer ${token}`);

    // Then
    expect(syncRes.status).toBe(200);
    expect(syncRes.body.bestScore).toBe(400);
    expect(syncRes.body.levelRecords).toHaveLength(1);

    expect(hydrateAll.status).toBe(200);
    expect(hydrateAll.body.items).toHaveLength(3);
    const byGame = new Map<
      string,
      { bestScore: number; achievedAt: string | null; levelRecords: unknown[] }
    >(
      (
        hydrateAll.body.items as Array<{
          gameId: string;
          bestScore: number;
          achievedAt: string | null;
          levelRecords: unknown[];
        }>
      ).map((item) => [item.gameId, item]),
    );
    expect(byGame.get('hexa_fit')?.bestScore).toBe(400);
    expect(byGame.get('hexa_lines')?.bestScore).toBe(0);
    expect(byGame.get('hexa_lines')?.achievedAt).toBeNull();
    expect(byGame.get('hexa_merge')?.bestScore).toBe(0);

    expect(hydrateInvalid.status).toBe(400);
    expect(hydrateInvalid.body.code).toBe('UNSUPPORTED_GAME_ID');
  });

  it('should_serialize_concurrent_two_device_syncs_without_lost_updates_when_run_in_parallel', async () => {
    // Given
    const { token } = await registerAndGetToken();

    // When: two devices sync different hexa_fit levels simultaneously
    const [resA, resB] = await Promise.all([
      request(app.getHttpServer())
        .put('/api/v1/progress/hexa_fit')
        .set('Authorization', `Bearer ${token}`)
        .send({
          levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 400, fewestMoves: 8 }],
        }),
      request(app.getHttpServer())
        .put('/api/v1/progress/hexa_fit')
        .set('Authorization', `Bearer ${token}`)
        .send({
          levelRecords: [{ levelNumber: 2, stars: 2, bestScore: 350, fewestMoves: 11 }],
        }),
    ]);

    const finalState = await request(app.getHttpServer())
      .get('/api/v1/progress?gameId=hexa_fit')
      .set('Authorization', `Bearer ${token}`);

    // Then
    expect(resA.status).toBe(200);
    expect(resB.status).toBe(200);
    expect(finalState.status).toBe(200);
    expect(finalState.body.items[0].bestScore).toBe(750);
    expect(finalState.body.items[0].levelRecords).toHaveLength(2);
  });

  it('should_return_401_session_expired_or_invalid_when_jwt_user_was_deleted_from_database', async () => {
    // Given
    const { token, userId } = await registerAndGetToken();
    await dataSource.query('DELETE FROM "users" WHERE "id" = $1', [userId]);

    // When
    const res = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${token}`)
      .send({ bestScore: 250 });

    // Then
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
  });
});
