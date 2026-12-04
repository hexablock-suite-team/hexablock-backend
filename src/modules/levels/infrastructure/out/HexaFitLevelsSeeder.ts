import { Inject, Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GameId, GameVariantRegistry } from '../../../../shared/core/domain';
import { CLOCK_PORT, IClock, ILoggerPort, LOGGER_PORT } from '../../../../shared/ports/out';
import {
  createLevelsVariantRegistry,
  Difficulty,
  LevelDefinition,
  LevelVersion,
} from '../../core/domain';
import { ILevelRepository, LEVEL_REPOSITORY_PORT } from '../../ports/out';
import { HEXA_FIT_SEED_LEVELS } from './HexaFitLevelsData';

/**
 * Idempotent `hexa_fit` level catalog seeder (`UC-019`, `Q19`).
 * Runs on startup only when `SEED_ON_BOOT=true`.
 */
@Injectable()
export class HexaFitLevelsSeeder implements OnApplicationBootstrap {
  private readonly variantRegistry: GameVariantRegistry = createLevelsVariantRegistry();

  constructor(
    private readonly configService: ConfigService,
    @Inject(LEVEL_REPOSITORY_PORT)
    private readonly levelRepository: ILevelRepository,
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

    let insertedCount = 0;
    const now = this.clock.now();

    for (const spec of HEXA_FIT_SEED_LEVELS) {
      const figureCells = spec.pieces.flatMap((piece) =>
        piece.cells.map((cell) => ({ q: cell.q, r: cell.r })),
      );
      const level = LevelDefinition.create(
        {
          gameId: GameId.HEXA_FIT,
          levelNumber: spec.levelNumber,
          difficulty: Difficulty.of(spec.difficulty),
          version: LevelVersion.initial(),
          config: {
            figure: { cells: figureCells },
            pieces: spec.pieces.map((piece) => ({
              pieceId: piece.pieceId,
              cells: piece.cells.map((cell) => ({ q: cell.q, r: cell.r })),
            })),
            parMoves: spec.parMoves,
          },
          updatedAt: now,
        },
        this.variantRegistry,
      );

      const inserted = await this.levelRepository.saveIfNotExists(level);
      if (inserted) {
        insertedCount += 1;
      }
    }

    if (insertedCount > 0) {
      this.logger.info('[Seed] Provisioned hexa_fit levels catalog', {
        insertedCount,
        totalCatalog: HEXA_FIT_SEED_LEVELS.length,
      });
    }
  }
}
