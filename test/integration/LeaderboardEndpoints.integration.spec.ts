import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { CLOCK_PORT } from '../../src/shared/ports/out';
import { FixedClock } from '../_support/fakes/FixedClock';
import { truncatePublicTables } from '../_support/truncate-tables';

describe('Leaderboard HTTP Endpoints & PostgreSQL 16 Queries (Seam 2 — UC-017)', () => {
  let app: INestApplication;
  const clock = new FixedClock(['2026-12-01T09:00:00.000Z']);

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(clock)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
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
    username: string,
    email: string,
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

  it('should_allow_guest_leaderboard_query_with_null_current_player_when_no_authorization_header_is_sent', async () => {
    // Given: a registered player has synced a score, and a guest queries without Authorization
    const ana = await registerAndGetToken('ana_guest_lb', 'ana_guest_lb@example.com');
    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${ana.token}`)
      .send({ bestScore: 1200 });

    // When
    const res = await request(app.getHttpServer()).get('/api/v1/leaderboard?gameId=hexa_lines');

    // Then
    expect(res.status).toBe(200);
    expect(res.body.gameId).toBe('hexa_lines');
    expect(res.body.levelNumber).toBeNull();
    expect(res.body.totalEntries).toBe(1);
    expect(res.body.entries).toHaveLength(1);
    expect(res.body.entries[0]).toMatchObject({
      rank: 1,
      userId: ana.userId,
      username: 'ana_guest_lb',
      score: 1200,
    });
    expect(res.body.currentPlayer).toBeNull();
  });

  it('should_reject_invalid_or_expired_bearer_token_when_querying_leaderboard', async () => {
    // Given: an invalid Bearer token is supplied on an optional-auth endpoint

    // When
    const res = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_lines')
      .set('Authorization', 'Bearer invalid.token.value');

    // Then
    expect(res.status).toBe(401);
    expect(res.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
  });

  it('should_reject_missing_or_unsupported_game_id_and_endless_level_number_when_querying', async () => {
    // Given
    const { token } = await registerAndGetToken('lb_guard_user', 'lb_guard@example.com');

    // When
    const missingGameId = await request(app.getHttpServer())
      .get('/api/v1/leaderboard')
      .set('Authorization', `Bearer ${token}`);

    const unknownGameId = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_sort')
      .set('Authorization', `Bearer ${token}`);

    const endlessWithLevel = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_lines&levelNumber=1')
      .set('Authorization', `Bearer ${token}`);

    // Then
    expect(missingGameId.status).toBe(400);
    expect(missingGameId.body.code).toBe('VALIDATION_ERROR');
    expect(unknownGameId.status).toBe(400);
    expect(unknownGameId.body.code).toBe('UNSUPPORTED_GAME_ID');
    expect(endlessWithLevel.status).toBe(400);
    expect(endlessWithLevel.body.code).toBe('UNSUPPORTED_VARIANT_OPERATION');
  });

  it('should_rank_players_with_tie_breakers_exclude_zero_scores_and_return_out_of_page_current_player_when_paginated', async () => {
    // Given: Ana (1000 @ 10:00), Luis (1000 @ 12:00), Carlos (1500 @ 14:00), Zero (0 @ 15:00)
    const ana = await registerAndGetToken('ana_lb', 'ana_lb@example.com');
    const luis = await registerAndGetToken('luis_lb', 'luis_lb@example.com');
    const carlos = await registerAndGetToken('carlos_lb', 'carlos_lb@example.com');
    const zeroPlayer = await registerAndGetToken('zero_lb', 'zero_lb@example.com');

    clock.setNow('2026-12-01T10:00:00.000Z');
    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${ana.token}`)
      .send({ bestScore: 1000 });

    clock.setNow('2026-12-01T12:00:00.000Z');
    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${luis.token}`)
      .send({ bestScore: 1000 });

    clock.setNow('2026-12-01T14:00:00.000Z');
    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${carlos.token}`)
      .send({ bestScore: 1500 });

    clock.setNow('2026-12-01T15:00:00.000Z');
    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_lines')
      .set('Authorization', `Bearer ${zeroPlayer.token}`)
      .send({ bestScore: 0 });

    // When: Luis (rank 3) requests top 2
    const pageRes = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_lines&limit=2&offset=0')
      .set('Authorization', `Bearer ${luis.token}`);

    // Then
    expect(pageRes.status).toBe(200);
    expect(pageRes.body.gameId).toBe('hexa_lines');
    expect(pageRes.body.levelNumber).toBeNull();
    expect(pageRes.body.totalEntries).toBe(3);
    expect(pageRes.body.entries).toHaveLength(2);
    expect(pageRes.body.entries[0]).toMatchObject({
      rank: 1,
      userId: carlos.userId,
      username: 'carlos_lb',
      score: 1500,
    });
    expect(pageRes.body.entries[1]).toMatchObject({
      rank: 2,
      userId: ana.userId,
      username: 'ana_lb',
      score: 1000,
    });
    expect(pageRes.body.currentPlayer).toMatchObject({
      rank: 3,
      userId: luis.userId,
      username: 'luis_lb',
      score: 1000,
    });

    // When: zeroPlayer queries -> currentPlayer is null
    const zeroRes = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_lines')
      .set('Authorization', `Bearer ${zeroPlayer.token}`);

    // Then
    expect(zeroRes.status).toBe(200);
    expect(zeroRes.body.totalEntries).toBe(3);
    expect(zeroRes.body.currentPlayer).toBeNull();
  });

  it('should_return_per_level_and_aggregate_rankings_when_querying_hexa_fit', async () => {
    // Given
    const ana = await registerAndGetToken('ana_fit', 'ana_fit@example.com');
    const luis = await registerAndGetToken('luis_fit', 'luis_fit@example.com');

    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_fit')
      .set('Authorization', `Bearer ${ana.token}`)
      .send({
        levelRecords: [
          { levelNumber: 1, stars: 3, bestScore: 500 },
          { levelNumber: 2, stars: 2, bestScore: 200 },
        ],
      });

    await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_fit')
      .set('Authorization', `Bearer ${luis.token}`)
      .send({
        levelRecords: [{ levelNumber: 2, stars: 3, bestScore: 450 }],
      });

    // When
    const level2Res = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_fit&levelNumber=2')
      .set('Authorization', `Bearer ${ana.token}`);

    const aggregateRes = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_fit')
      .set('Authorization', `Bearer ${luis.token}`);

    // Then
    expect(level2Res.status).toBe(200);
    expect(level2Res.body.levelNumber).toBe(2);
    expect(level2Res.body.totalEntries).toBe(2);
    expect(
      level2Res.body.entries.map((e: { username: string; score: number }) => [e.username, e.score]),
    ).toEqual([
      ['luis_fit', 450],
      ['ana_fit', 200],
    ]);
    expect(level2Res.body.currentPlayer).toMatchObject({
      rank: 2,
      username: 'ana_fit',
      score: 200,
    });

    expect(aggregateRes.status).toBe(200);
    expect(aggregateRes.body.levelNumber).toBeNull();
    expect(aggregateRes.body.totalEntries).toBe(2);
    expect(
      aggregateRes.body.entries.map((e: { username: string; score: number }) => [
        e.username,
        e.score,
      ]),
    ).toEqual([
      ['ana_fit', 700],
      ['luis_fit', 450],
    ]);
    expect(aggregateRes.body.currentPlayer).toMatchObject({
      rank: 2,
      username: 'luis_fit',
      score: 450,
    });
  });
});
