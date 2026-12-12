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
import { HexaFitLevelsSeeder } from '../../src/modules/levels/infrastructure/out';
import { ILevelRepository, LEVEL_REPOSITORY_PORT } from '../../src/modules/levels/ports/out';
import { GameId } from '../../src/shared/core/domain';
import { truncatePublicTables } from '../_support/truncate-tables';

describe('HexaFitLevelsSeeder Integration (Supertest + PostgreSQL 16)', () => {
  let originalSeedOnBoot: string | undefined;

  beforeEach(() => {
    originalSeedOnBoot = process.env.SEED_ON_BOOT;
  });

  afterEach(() => {
    if (originalSeedOnBoot === undefined) {
      delete process.env.SEED_ON_BOOT;
    } else {
      process.env.SEED_ON_BOOT = originalSeedOnBoot;
    }
  });

  async function bootApp(): Promise<INestApplication> {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    const app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    return app;
  }

  it('should_do_nothing_when_seed_on_boot_is_false', async () => {
    // Given
    process.env.SEED_ON_BOOT = 'false';
    const app = await bootApp();
    try {
      await truncatePublicTables(app);
      const seeder = app.get(HexaFitLevelsSeeder);

      // When
      await seeder.seed();
      const res = await request(app.getHttpServer()).get('/api/v1/levels?gameId=hexa_fit');

      // Then
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    } finally {
      await app.close();
    }
  });

  interface ListedLevel {
    readonly gameId: string;
    readonly levelNumber: number;
    readonly difficulty: string;
    readonly version: number;
    readonly config: {
      readonly levelId?: string;
      readonly parMoves?: number;
      readonly parSeconds?: number;
      readonly solution?: readonly unknown[];
      readonly order?: unknown;
    };
  }

  async function listHexaFitLevels(app: INestApplication): Promise<ListedLevel[]> {
    const res = await request(app.getHttpServer()).get('/api/v1/levels?gameId=hexa_fit');
    expect(res.status).toBe(200);
    return res.body as ListedLevel[];
  }

  it('should_seed_the_15_game_levels_with_level_id_and_par_idempotently_when_seed_on_boot_is_true', async () => {
    // Given
    process.env.SEED_ON_BOOT = 'false';
    const app = await bootApp();
    try {
      await truncatePublicTables(app);
      process.env.SEED_ON_BOOT = 'true';
      const seeder = app.get(HexaFitLevelsSeeder);
      const parser = new HexaFitLevelConfigParser();

      // When
      await seeder.seed();
      await seeder.seed();
      const levels = await listHexaFitLevels(app);

      // Then
      expect(levels).toHaveLength(15);
      expect(levels.map((l) => l.levelNumber)).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
      expect(levels.map((l) => l.config.levelId)).toEqual(
        Array.from({ length: 15 }, (_, i) => `hexa_fit_${String(i + 1).padStart(2, '0')}`),
      );
      // Known values from hexablock-game/assets/levels/levels.json (schemaVersion 1).
      expect(levels[0].config).toMatchObject({ parMoves: 4, parSeconds: 35 });
      expect(levels[3].config).toMatchObject({ parMoves: 8, parSeconds: 50 });
      expect(levels[14].config).toMatchObject({ parMoves: 27, parSeconds: 115 });
      expect(levels[0].config.solution).toHaveLength(3);
      expect(levels[14].config.solution).toHaveLength(9);
      expect(levels.map((l) => l.difficulty)).toEqual([
        ...Array<string>(5).fill('EASY'),
        ...Array<string>(5).fill('MEDIUM'),
        ...Array<string>(5).fill('HARD'),
      ]);

      for (const level of levels) {
        expect(level.gameId).toBe('hexa_fit');
        expect(level.version).toBe(1);
        expect(level.config).not.toHaveProperty('order');

        // Exact tileability: piece areas add up to the figure area.
        const parsed = parser.parse(level.config);
        expect(parsed).toBeInstanceOf(FitLevelConfig);
        const pieceArea = parsed.pieces.reduce((sum, piece) => sum + piece.cells.length, 0);
        expect(pieceArea).toBe(parsed.figure.cells.length);
      }
    } finally {
      await app.close();
    }
  });

  function twoCellFitLevel(levelNumber: number, levelId?: string) {
    return LevelDefinition.create(
      {
        gameId: GameId.HEXA_FIT,
        levelNumber,
        difficulty: Difficulty.of('HARD'),
        version: LevelVersion.initial(),
        config: new HexaFitLevelConfigParser().parse({
          figure: {
            cells: [
              { q: 0, r: 0 },
              { q: 1, r: 0 },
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
          ],
          parMoves: 1,
          ...(levelId === undefined ? {} : { levelId }),
        }),
        updatedAt: new Date('2026-12-01T00:00:00.000Z'),
      },
      createLevelsVariantRegistry(),
    );
  }

  it('should_replace_an_outdated_level_bump_its_version_and_keep_level_records_when_seeding_over_an_old_catalog', async () => {
    // Given
    process.env.SEED_ON_BOOT = 'false';
    const app = await bootApp();
    try {
      await truncatePublicTables(app);
      await app.get<ILevelRepository>(LEVEL_REPOSITORY_PORT).save(twoCellFitLevel(1));
      const registerRes = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
        username: 'seed_player',
        email: 'seed_player@example.com',
        password: 'StrongPassword123!',
      });
      expect(registerRes.status).toBe(201);
      const playerToken = registerRes.body.accessToken as string;
      const syncRes = await request(app.getHttpServer())
        .put('/api/v1/progress/hexa_fit')
        .set('Authorization', `Bearer ${playerToken}`)
        .send({ levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 500, fewestMoves: 1 }] });
      expect(syncRes.status).toBe(200);
      process.env.SEED_ON_BOOT = 'true';
      const seeder = app.get(HexaFitLevelsSeeder);

      // When
      await seeder.seed();
      await seeder.seed();
      const levels = await listHexaFitLevels(app);
      const progressRes = await request(app.getHttpServer())
        .get('/api/v1/progress?gameId=hexa_fit')
        .set('Authorization', `Bearer ${playerToken}`);

      // Then
      expect(levels).toHaveLength(15);
      expect(levels[0]).toMatchObject({
        levelNumber: 1,
        difficulty: 'EASY',
        version: 2,
        config: { levelId: 'hexa_fit_01', parMoves: 4, parSeconds: 35 },
      });
      expect(levels.slice(1).every((l) => l.version === 1)).toBe(true);
      expect(progressRes.status).toBe(200);
      expect(progressRes.body.items[0].levelRecords).toHaveLength(1);
      expect(progressRes.body.items[0].levelRecords[0]).toMatchObject({
        levelNumber: 1,
        stars: 3,
        bestScore: 500,
      });
    } finally {
      await app.close();
    }
  });

  it('should_fail_naming_the_level_number_and_level_id_when_another_level_already_uses_a_seeded_level_id', async () => {
    // Given
    process.env.SEED_ON_BOOT = 'false';
    const app = await bootApp();
    try {
      await truncatePublicTables(app);
      await app
        .get<ILevelRepository>(LEVEL_REPOSITORY_PORT)
        .save(twoCellFitLevel(20, 'hexa_fit_03'));
      process.env.SEED_ON_BOOT = 'true';
      const seeder = app.get(HexaFitLevelsSeeder);

      // When
      const seeding = seeder.seed();

      // Then
      await expect(seeding).rejects.toThrow(
        "Seed failed: hexa_fit level 3 cannot use levelId 'hexa_fit_03' because another hexa_fit level already uses it.",
      );
    } finally {
      await app.close();
    }
  });
});
