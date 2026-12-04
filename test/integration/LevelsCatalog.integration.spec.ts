import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import {
  createLevelsVariantRegistry,
  Difficulty,
  LevelDefinition,
  LevelVersion,
} from '../../src/modules/levels/core/domain';
import { LevelMapper } from '../../src/modules/levels/infrastructure/out';
import { LEVEL_REPOSITORY_PORT, ILevelRepository } from '../../src/modules/levels/ports/out';
import { GameId } from '../../src/shared/core/domain';
import { truncatePublicTables } from '../_support/truncate-tables';

describe('Levels Catalog & Persistence Integration (Supertest + PostgreSQL 16)', () => {
  let app: INestApplication;
  let levelRepository: ILevelRepository;
  const registry = createLevelsVariantRegistry();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    levelRepository = app.get<ILevelRepository>(LEVEL_REPOSITORY_PORT);
  });

  beforeEach(async () => {
    await truncatePublicTables(app);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  function buildLevel(levelNumber: number, difficulty: 'EASY' | 'MEDIUM' | 'HARD', version = 1) {
    return LevelDefinition.create(
      {
        gameId: GameId.HEXA_FIT,
        levelNumber,
        difficulty: Difficulty.of(difficulty),
        version: LevelVersion.of(version),
        config: {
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
          parMoves: 2,
        },
        updatedAt: new Date('2026-12-04T12:00:00.000Z'),
      },
      registry,
    );
  }

  it('should_round_trip_level_definition_through_postgres_mapper_when_persisted', async () => {
    // Given
    const original = buildLevel(7, 'MEDIUM', 3);

    // When
    const orm = LevelMapper.toPersistence(original);
    await levelRepository.save(original);
    const loaded = await levelRepository.findByKey(GameId.HEXA_FIT, 7);

    // Then
    expect(orm.gameId).toBe('hexa_fit');
    expect(orm.levelNumber).toBe(7);
    expect(loaded).not.toBeNull();
    expect(loaded!.toSnapshot()).toEqual(original.toSnapshot());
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
    // Given / When
    const missingRes = await request(app.getHttpServer()).get('/api/v1/levels');
    const unknownRes = await request(app.getHttpServer()).get('/api/v1/levels?gameId=hexa_sort');
    const endlessLinesRes = await request(app.getHttpServer()).get(
      '/api/v1/levels?gameId=hexa_lines',
    );
    const endlessMergeRes = await request(app.getHttpServer()).get(
      '/api/v1/levels?gameId=hexa_merge',
    );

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
});
