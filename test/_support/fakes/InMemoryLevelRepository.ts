import { LevelDefinition } from '../../../src/modules/levels/core/domain';
import { ILevelRepository } from '../../../src/modules/levels/ports/out';
import { DuplicateLevelIdError, GameId, VariantLevelConfig } from '../../../src/shared/core/domain';

/** Mirrors the Postgres PK `(gameId, levelNumber)` and the unique index `UQ_levels_game_level_id`. */
export class InMemoryLevelRepository implements ILevelRepository {
  private readonly levels = new Map<string, LevelDefinition<VariantLevelConfig>>();

  private static key(gameId: GameId, levelNumber: number): string {
    return `${gameId.value}:${levelNumber}`;
  }

  private static levelIdOf(level: LevelDefinition<VariantLevelConfig>): string | undefined {
    const levelId = (level.config as { levelId?: unknown }).levelId;
    return typeof levelId === 'string' ? levelId : undefined;
  }

  public async findByGameIdOrdered(gameId: GameId): Promise<LevelDefinition<VariantLevelConfig>[]> {
    return Array.from(this.levels.values())
      .filter((level) => level.gameId.equals(gameId))
      .sort((a, b) => a.levelNumber - b.levelNumber);
  }

  public async findByKey(
    gameId: GameId,
    levelNumber: number,
  ): Promise<LevelDefinition<VariantLevelConfig> | null> {
    return this.levels.get(InMemoryLevelRepository.key(gameId, levelNumber)) ?? null;
  }

  public async save(level: LevelDefinition<VariantLevelConfig>): Promise<void> {
    this.assertLevelIdIsFree(level);
    this.levels.set(InMemoryLevelRepository.key(level.gameId, level.levelNumber), level);
  }

  public async saveIfNotExists(level: LevelDefinition<VariantLevelConfig>): Promise<boolean> {
    const key = InMemoryLevelRepository.key(level.gameId, level.levelNumber);
    if (this.levels.has(key)) {
      return false;
    }
    this.assertLevelIdIsFree(level);
    this.levels.set(key, level);
    return true;
  }

  private assertLevelIdIsFree(level: LevelDefinition<VariantLevelConfig>): void {
    const levelId = InMemoryLevelRepository.levelIdOf(level);
    if (levelId === undefined) {
      return;
    }
    const takenByAnotherLevel = Array.from(this.levels.values()).some(
      (stored) =>
        stored.gameId.equals(level.gameId) &&
        stored.levelNumber !== level.levelNumber &&
        InMemoryLevelRepository.levelIdOf(stored) === levelId,
    );
    if (takenByAnotherLevel) {
      throw new DuplicateLevelIdError(level.gameId.value, levelId);
    }
  }
}
