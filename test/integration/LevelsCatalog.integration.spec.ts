import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import {
  createLevelsVariantRegistry,
  Difficulty,
  FitLevelConfig,
  HexaFitLevelConfigParser,
  LevelDefinition,
  LevelVersion,
} from '../../src/modules/levels/core/domain';
import { LevelMapper } from '../../src/modules/levels/infrastructure/out';
import { ILevelRepository, LEVEL_REPOSITORY_PORT } from '../../src/modules/levels/ports/out';
import { GameId } from '../../src/shared/core/domain';
import { ITokenService, TOKEN_SERVICE_PORT } from '../../src/shared/ports/out';
import { DataSource } from 'typeorm';
import { truncatePublicTables } from '../_support/truncate-tables';

describe('Levels Catalog & Persistence Integration (Supertest + PostgreSQL 16)', () => {
  let app: INestApplication;
  let levelRepository: ILevelRepository;
  let tokenService: ITokenService;
  const registry = createLevelsVariantRegistry();
  const fitParser = new HexaFitLevelConfigParser();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    levelRepository = app.get<ILevelRepository>(LEVEL_REPOSITORY_PORT);
    tokenService = app.get<ITokenService>(TOKEN_SERVICE_PORT);
  });

  async function signAdminToken(): Promise<string> {
    const issued = await tokenService.issueAccessToken({
      sub: '00000000-0000-4000-8000-000000000001',
      username: 'levels_admin',
      email: 'admin@example.com',
      role: 'ADMIN',
    });
    return issued.accessToken;
  }

  async function registerPlayer(): Promise<string> {
    const res = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'levels_player',
      email: 'levels_player@example.com',
      password: 'StrongPassword123!',
    });
    expect(res.status).toBe(201);
    return res.body.accessToken as string;
  }

  beforeEach(async () => {
    await truncatePublicTables(app);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  function rawFitConfig(parMoves = 2) {
    return {
      figure: {
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 0, r: 1 },
        ],
      },
      pieces: [
        {
          pieceId: 'p1',
          cells: [
            { q: 0, r: 0 },
            { q: 1, r: 0 },
          ],
        },
        {
          pieceId: 'p2',
          cells: [{ q: 0, r: 1 }],
        },
      ],
      parMoves,
    };
  }

  function buildLevel(
    levelNumber: number,
    difficulty: 'EASY' | 'MEDIUM' | 'HARD',
    version = 1,
    parMoves = 2,
  ): LevelDefinition<FitLevelConfig> {
    return LevelDefinition.create(
      {
        gameId: GameId.HEXA_FIT,
        levelNumber,
        difficulty: Difficulty.of(difficulty),
        version: LevelVersion.of(version),
        config: fitParser.parse(rawFitConfig(parMoves)),
        updatedAt: new Date('2026-12-04T12:00:00.000Z'),
      },
      registry,
    );
  }

  it('should_round_trip_level_definition_through_postgres_mapper_when_persisted', async () => {
    // Given
    const original = buildLevel(7, 'MEDIUM', 3);

    // When
    const orm = LevelMapper.toPersistence(original, registry);
    await levelRepository.save(original);
    const loaded = await levelRepository.findByKey(GameId.HEXA_FIT, 7);

    // Then
    expect(orm.gameId).toBe('hexa_fit');
    expect(orm.levelNumber).toBe(7);
    expect(orm.config).toEqual(rawFitConfig(2));
    expect(loaded).not.toBeNull();
    expect(loaded!.config).toBeInstanceOf(FitLevelConfig);
    expect(loaded!.config.kind).toBe('hexa_fit');
    expect(loaded).toEqual(original);
  });

  it('should_return_ordered_levels_and_support_weak_etag_304_when_called_without_jwt', async () => {
    // Given
    await levelRepository.save(buildLevel(3, 'HARD', 2));
    await levelRepository.save(buildLevel(1, 'EASY', 1));
    await levelRepository.save(buildLevel(2, 'MEDIUM', 4));

    // When
    const firstRes = await request(app.getHttpServer()).get('/api/v1/levels?gameId=hexa_fit');
    const etag = firstRes.headers.etag as string;
    const cachedRes = await request(app.getHttpServer())
      .get('/api/v1/levels?gameId=hexa_fit')
      .set('If-None-Match', etag);
    const staleRes = await request(app.getHttpServer())
      .get('/api/v1/levels?gameId=hexa_fit')
      .set('If-None-Match', 'W/"levels-hexa_fit-3-1"');

    // Then
    expect(firstRes.status).toBe(200);
    expect(etag).toBe('W/"levels-hexa_fit-3-4"');
    expect(firstRes.body.map((item: { levelNumber: number }) => item.levelNumber)).toEqual([
      1, 2, 3,
    ]);
    expect(cachedRes.status).toBe(304);
    expect(cachedRes.headers.etag).toBe(etag);
    expect(staleRes.status).toBe(200);
    expect(staleRes.body).toHaveLength(3);
  });

  it('should_return_400_error_envelope_when_game_id_is_missing_unknown_or_endless', async () => {
    // Given
    const server = app.getHttpServer();

    // When
    const missingRes = await request(server).get('/api/v1/levels');
    const unknownRes = await request(server).get('/api/v1/levels?gameId=hexa_sort');
    const endlessLinesRes = await request(server).get('/api/v1/levels?gameId=hexa_lines');
    const endlessMergeRes = await request(server).get('/api/v1/levels?gameId=hexa_merge');

    // Then
    expect(missingRes.status).toBe(400);
    expect(missingRes.body.code).toBe('VALIDATION_ERROR');

    expect(unknownRes.status).toBe(400);
    expect(unknownRes.body.code).toBe('UNSUPPORTED_GAME_ID');

    expect(endlessLinesRes.status).toBe(400);
    expect(endlessLinesRes.body.code).toBe('UNSUPPORTED_VARIANT_OPERATION');

    expect(endlessMergeRes.status).toBe(400);
    expect(endlessMergeRes.body.code).toBe('UNSUPPORTED_VARIANT_OPERATION');
  });

  it('should_publish_new_level_at_version_one_and_reject_duplicate_when_called_by_admin', async () => {
    // Given
    const adminToken = await signAdminToken();
    const payload = {
      gameId: 'hexa_fit',
      levelNumber: 16,
      difficulty: 'MEDIUM',
      config: rawFitConfig(2),
    };

    // When
    const createRes = await request(app.getHttpServer())
      .post('/api/v1/levels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);
    const dupRes = await request(app.getHttpServer())
      .post('/api/v1/levels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    // Then
    expect(createRes.status).toBe(201);
    expect(createRes.body).toMatchObject({
      gameId: 'hexa_fit',
      levelNumber: 16,
      difficulty: 'MEDIUM',
      version: 1,
      config: rawFitConfig(2),
    });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.code).toBe('DUPLICATE_LEVEL_NUMBER');
  });

  it('should_reject_level_write_endpoints_with_401_or_403_when_unauthenticated_or_player', async () => {
    // Given
    const playerToken = await registerPlayer();
    const validBody = {
      gameId: 'hexa_fit',
      levelNumber: 17,
      difficulty: 'EASY',
      config: rawFitConfig(2),
    };

    // When
    const unauthPost = await request(app.getHttpServer()).post('/api/v1/levels').send(validBody);
    const playerPost = await request(app.getHttpServer())
      .post('/api/v1/levels')
      .set('Authorization', `Bearer ${playerToken}`)
      .send(validBody);
    const unauthPut = await request(app.getHttpServer())
      .put('/api/v1/levels/hexa_fit/1')
      .send({ difficulty: 'HARD', config: validBody.config });
    const playerPut = await request(app.getHttpServer())
      .put('/api/v1/levels/hexa_fit/1')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({ difficulty: 'HARD', config: validBody.config });

    // Then
    expect(unauthPost.status).toBe(401);
    expect(playerPost.status).toBe(403);
    expect(playerPost.body.code).toBe('FORBIDDEN_ROLE');
    expect(unauthPut.status).toBe(401);
    expect(playerPut.status).toBe(403);
    expect(playerPut.body.code).toBe('FORBIDDEN_ROLE');
  });

  it('should_reject_level_publish_with_400_when_area_mismatches_or_variant_is_endless', async () => {
    // Given
    const adminToken = await signAdminToken();
    const badAreaConfig = {
      figure: {
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 0, r: 1 },
        ],
      },
      pieces: [{ pieceId: 'p1', cells: [{ q: 0, r: 0 }] }],
      parMoves: 1,
    };

    // When
    const badAreaRes = await request(app.getHttpServer())
      .post('/api/v1/levels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        gameId: 'hexa_fit',
        levelNumber: 18,
        difficulty: 'EASY',
        config: badAreaConfig,
      });
    const endlessRes = await request(app.getHttpServer())
      .post('/api/v1/levels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        gameId: 'hexa_lines',
        levelNumber: 1,
        difficulty: 'EASY',
        config: rawFitConfig(2),
      });

    // Then
    expect(badAreaRes.status).toBe(400);
    expect(badAreaRes.body.code).toBe('INVALID_LEVEL_AREA');
    expect(endlessRes.status).toBe(400);
    expect(endlessRes.body.code).toBe('UNSUPPORTED_VARIANT_OPERATION');
  });

  it('should_update_level_increment_version_refresh_etag_and_preserve_player_progress_when_admin_updates', async () => {
    // Given
    const adminToken = await signAdminToken();
    const playerToken = await registerPlayer();
    await levelRepository.save(buildLevel(1, 'EASY', 1));

    const syncRes = await request(app.getHttpServer())
      .put('/api/v1/progress/hexa_fit')
      .set('Authorization', `Bearer ${playerToken}`)
      .send({
        levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 500, fewestMoves: 4 }],
      });
    expect(syncRes.status).toBe(200);

    const initialListRes = await request(app.getHttpServer()).get('/api/v1/levels?gameId=hexa_fit');
    const initialEtag = initialListRes.headers.etag as string;

    const updatedConfig = rawFitConfig(5);

    // When
    const updateRes = await request(app.getHttpServer())
      .put('/api/v1/levels/hexa_fit/1')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        difficulty: 'HARD',
        config: updatedConfig,
      });
    const refreshedListRes = await request(app.getHttpServer())
      .get('/api/v1/levels?gameId=hexa_fit')
      .set('If-None-Match', initialEtag);
    const progressRes = await request(app.getHttpServer())
      .get('/api/v1/progress?gameId=hexa_fit')
      .set('Authorization', `Bearer ${playerToken}`);
    const leaderboardRes = await request(app.getHttpServer())
      .get('/api/v1/leaderboard?gameId=hexa_fit&levelNumber=1')
      .set('Authorization', `Bearer ${playerToken}`);

    // Then
    expect(updateRes.status).toBe(200);
    expect(updateRes.body).toMatchObject({
      gameId: 'hexa_fit',
      levelNumber: 1,
      difficulty: 'HARD',
      version: 2,
      config: updatedConfig,
    });
    expect(refreshedListRes.status).toBe(200);
    expect(refreshedListRes.headers.etag).toBe('W/"levels-hexa_fit-1-2"');
    expect(refreshedListRes.headers.etag).not.toBe(initialEtag);
    expect(progressRes.status).toBe(200);
    expect(progressRes.body.items[0].levelRecords[0]).toMatchObject({
      levelNumber: 1,
      stars: 3,
      bestScore: 500,
    });
    expect(leaderboardRes.status).toBe(200);
    expect(leaderboardRes.body.entries).toHaveLength(1);
    expect(leaderboardRes.body.entries[0]).toMatchObject({
      rank: 1,
      username: 'levels_player',
      score: 500,
    });
    expect(leaderboardRes.body.currentPlayer).toMatchObject({
      rank: 1,
      username: 'levels_player',
      score: 500,
    });
  });

  it('should_return_404_level_not_found_when_updating_nonexistent_level', async () => {
    // Given
    const adminToken = await signAdminToken();

    // When
    const res = await request(app.getHttpServer())
      .put('/api/v1/levels/hexa_fit/999')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        difficulty: 'HARD',
        config: rawFitConfig(2),
      });

    // Then
    expect(res.status).toBe(404);
    expect(res.body.code).toBe('LEVEL_NOT_FOUND');
  });

  function rawFitConfigWithLevelId(levelId: string) {
    return { ...rawFitConfig(2), parSeconds: 35, levelId };
  }

  async function publishAsAdmin(adminToken: string, levelNumber: number, levelId: string) {
    return request(app.getHttpServer())
      .post('/api/v1/levels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        gameId: 'hexa_fit',
        levelNumber,
        difficulty: 'EASY',
        config: rawFitConfigWithLevelId(levelId),
      });
  }

  it('should_return_409_duplicate_level_id_when_publishing_a_level_id_already_in_use', async () => {
    // Given
    const adminToken = await signAdminToken();
    const firstRes = await publishAsAdmin(adminToken, 16, 'hexa_fit_16');

    // When
    const dupRes = await publishAsAdmin(adminToken, 17, 'hexa_fit_16');
    const listRes = await request(app.getHttpServer()).get('/api/v1/levels?gameId=hexa_fit');

    // Then
    expect(firstRes.status).toBe(201);
    expect(firstRes.body.config).toEqual(rawFitConfigWithLevelId('hexa_fit_16'));
    expect(dupRes.status).toBe(409);
    expect(dupRes.body).toMatchObject({ statusCode: 409, code: 'DUPLICATE_LEVEL_ID' });
    expect(dupRes.body).toHaveProperty('timestamp');
    expect(dupRes.body).toHaveProperty('path', '/api/v1/levels');
    expect(JSON.stringify(dupRes.body)).not.toMatch(/UQ_levels|duplicate key|23505/);
    expect((listRes.body as Array<{ levelNumber: number }>).map((l) => l.levelNumber)).toEqual([
      16,
    ]);
  });

  it('should_return_409_when_updating_to_another_levels_level_id_and_200_when_keeping_its_own', async () => {
    // Given
    const adminToken = await signAdminToken();
    await publishAsAdmin(adminToken, 16, 'hexa_fit_16');
    await publishAsAdmin(adminToken, 17, 'hexa_fit_17');

    // When
    const takeOtherRes = await request(app.getHttpServer())
      .put('/api/v1/levels/hexa_fit/17')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ difficulty: 'HARD', config: rawFitConfigWithLevelId('hexa_fit_16') });
    const keepOwnRes = await request(app.getHttpServer())
      .put('/api/v1/levels/hexa_fit/17')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ difficulty: 'HARD', config: rawFitConfigWithLevelId('hexa_fit_17') });

    // Then
    expect(takeOtherRes.status).toBe(409);
    expect(takeOtherRes.body.code).toBe('DUPLICATE_LEVEL_ID');
    expect(keepOwnRes.status).toBe(200);
    expect(keepOwnRes.body).toMatchObject({
      levelNumber: 17,
      difficulty: 'HARD',
      version: 2,
      config: { levelId: 'hexa_fit_17' },
    });
  });

  it('should_reject_rows_at_the_database_level_when_par_seconds_is_invalid_or_level_id_is_duplicated', async () => {
    // Given
    const dataSource = app.get(DataSource);
    const insert = (levelNumber: number, config: Record<string, unknown>) =>
      dataSource.query(
        `INSERT INTO "levels" ("game_id", "level_number", "difficulty", "version", "config", "updated_at")
         VALUES ('hexa_fit', $1, 'EASY', 1, $2::jsonb, now())`,
        [levelNumber, JSON.stringify(config)],
      );
    await insert(30, rawFitConfigWithLevelId('hexa_fit_30'));

    const insertOtherVariant = (config: Record<string, unknown>) =>
      dataSource.query(
        `INSERT INTO "levels" ("game_id", "level_number", "difficulty", "version", "config", "updated_at")
         VALUES ('fake_sort', 30, 'EASY', 1, $1::jsonb, now())`,
        [JSON.stringify(config)],
      );

    // When
    const zeroParResult = await insert(31, { ...rawFitConfig(2), parSeconds: 0 }).catch(
      (err: unknown) => err,
    );
    const stringParResult = await insert(32, { ...rawFitConfig(2), parSeconds: '35' }).catch(
      (err: unknown) => err,
    );
    const duplicateLevelIdResult = await insert(33, rawFitConfigWithLevelId('hexa_fit_30')).catch(
      (err: unknown) => err,
    );
    const otherVariantResult = await insertOtherVariant(rawFitConfigWithLevelId('hexa_fit_30'));

    // Then
    expect(zeroParResult).toBeInstanceOf(Error);
    expect((zeroParResult as Error).message).toMatch(/CHK_levels_par_seconds/);
    expect(stringParResult).toBeInstanceOf(Error);
    expect((stringParResult as Error).message).toMatch(/CHK_levels_par_seconds/);
    expect(duplicateLevelIdResult).toBeInstanceOf(Error);
    expect((duplicateLevelIdResult as Error).message).toMatch(/UQ_levels_game_level_id/);
    expect(otherVariantResult).toBeDefined();
  });
});
