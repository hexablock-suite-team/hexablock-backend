import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { FitLevelConfig, HexaFitLevelConfigParser } from '../../src/modules/levels/core/domain';
import { HexaFitLevelsSeeder } from '../../src/modules/levels/infrastructure/out';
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

  it('should_seed_at_least_15_valid_distinct_hexa_fit_levels_idempotently_when_seed_on_boot_is_true', async () => {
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
      const res = await request(app.getHttpServer()).get('/api/v1/levels?gameId=hexa_fit');

      // Then
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThanOrEqual(15);

      const levels = res.body as Array<{
        gameId: string;
        levelNumber: number;
        difficulty: string;
        version: number;
        config: unknown;
      }>;
      const difficulties = new Set(levels.map((l) => l.difficulty));
      expect(difficulties.has('EASY')).toBe(true);
      expect(difficulties.has('MEDIUM')).toBe(true);
      expect(difficulties.has('HARD')).toBe(true);

      const seenLevelNumbers = new Set<number>();
      for (const level of levels) {
        expect(level.gameId).toBe('hexa_fit');
        expect(level.version).toBe(1);
        expect(seenLevelNumbers.has(level.levelNumber)).toBe(false);
        seenLevelNumbers.add(level.levelNumber);

        // Verify exact tileability: all piece cells partition figure.cells cleanly
        const parsed = parser.parse(level.config);
        expect(parsed).toBeInstanceOf(FitLevelConfig);
        expect(parsed.kind).toBe('hexa_fit');
        const figureKeys = new Set(parsed.figure.cells.map((c) => c.key()));
        const coveredKeys = new Set<string>();
        for (const piece of parsed.pieces) {
          for (const cell of piece.cells) {
            expect(figureKeys.has(cell.key())).toBe(true);
            expect(coveredKeys.has(cell.key())).toBe(false);
            coveredKeys.add(cell.key());
          }
        }
        expect(coveredKeys.size).toBe(figureKeys.size);
      }
    } finally {
      await app.close();
    }
  });
});
