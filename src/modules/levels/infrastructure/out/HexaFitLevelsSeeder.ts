import { Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DuplicateLevelIdError, GameId, GameVariantRegistry } from '../../../../shared/core/domain';
import { CLOCK_PORT, IClock, ILoggerPort, LOGGER_PORT } from '../../../../shared/ports/out';
import { Difficulty, LevelDefinition, LevelVersion } from '../../core/domain';
import { ILevelRepository, LEVEL_REPOSITORY_PORT, LEVELS_VARIANT_REGISTRY } from '../../ports/out';
import { convertClientFitLevel } from './HexaFitClientLevelConverter';
import { HEXA_FIT_SEED_LEVELS } from './HexaFitLevelsData';

type SeedOutcome = 'inserted' | 'updated' | 'unchanged';

/**
 * Upserts the 15 game levels by `(gameId, levelNumber)` when `SEED_ON_BOOT=true` (issue #7).
 * The seed is the catalog's source of truth; `LevelRecord`s live in another table and survive.
 */
@Injectable()
export class HexaFitLevelsSeeder implements OnApplicationBootstrap {
  constructor(
    private readonly configService: ConfigService,
    @Inject(LEVEL_REPOSITORY_PORT)
    private readonly levelRepository: ILevelRepository,
    @Inject(LEVELS_VARIANT_REGISTRY)
    private readonly variantRegistry: GameVariantRegistry,
    @Inject(CLOCK_PORT)
    private readonly clock: IClock,
    @Inject(LOGGER_PORT)
    private readonly logger: ILoggerPort,
  ) {}

  public async onApplicationBootstrap(): Promise<void> {
    await this.seed();
  }

  public async seed(): Promise<void> {
    const seedOnBoot =
      process.env.SEED_ON_BOOT ?? this.configService.get<string>('SEED_ON_BOOT') ?? 'false';
    if (seedOnBoot.trim().toLowerCase() !== 'true') {
      return;
    }

    const counts: Record<SeedOutcome, number> = {
      inserted: 0,
      updated: 0,
      unchanged: 0,
    };
    for (const spec of HEXA_FIT_SEED_LEVELS) {
      counts[await this.upsertLevel(spec)] += 1;
    }

    // Logged on every run, so "nothing changed" is distinguishable from "seed did not run".
    this.logger.info('[Seed] Provisioned hexa_fit levels catalog', {
      insertedCount: counts.inserted,
      updatedCount: counts.updated,
      unchangedCount: counts.unchanged,
      totalCatalog: HEXA_FIT_SEED_LEVELS.length,
    });
  }

  private async upsertLevel(spec: (typeof HEXA_FIT_SEED_LEVELS)[number]): Promise<SeedOutcome> {
    const converted = convertClientFitLevel(spec);
    const parser = this.variantRegistry.getRequiredLevelConfigParser(GameId.HEXA_FIT);
    const config = parser.parse(converted.config);
    const difficulty = Difficulty.of(converted.difficulty);
    const now = this.clock.now();

    try {
      const existing = await this.levelRepository.findByKey(GameId.HEXA_FIT, converted.levelNumber);
      if (!existing) {
        const level = LevelDefinition.create(
          {
            gameId: GameId.HEXA_FIT,
            levelNumber: converted.levelNumber,
            difficulty,
            version: LevelVersion.initial(),
            config,
            updatedAt: now,
          },
          this.variantRegistry,
        );
        // `false` means a concurrent writer inserted it first; that row is left alone.
        return (await this.levelRepository.saveIfNotExists(level)) ? 'inserted' : 'unchanged';
      }

      if (
        existing.difficulty.value === difficulty.value &&
        JSON.stringify(parser.toJSON(existing.config)) === JSON.stringify(parser.toJSON(config))
      ) {
        return 'unchanged';
      }

      await this.levelRepository.save(
        existing.update({ difficulty, config, updatedAt: now }, this.variantRegistry),
      );
      return 'updated';
    } catch (error) {
      if (error instanceof DuplicateLevelIdError) {
        // Fail boot loudly: skipping would leave the catalog silently out of sync with the game.
        throw new Error(
          `Seed failed: hexa_fit level ${converted.levelNumber} cannot use levelId '${spec.levelId}' because another hexa_fit level already uses it.`,
          { cause: error },
        );
      }
      throw error;
    }
  }
}
