import { LevelDefinition } from '../../../src/modules/levels/core/domain';
import { ILevelRepository } from '../../../src/modules/levels/ports/out';
import { GameId } from '../../../src/shared/core/domain';

export class InMemoryLevelRepository implements ILevelRepository {
  private readonly levels = new Map<string, LevelDefinition>();

  private static key(gameId: GameId, levelNumber: number): string {
    return `${gameId.value}:${levelNumber}`;
  }

  public async findByGameIdOrdered(gameId: GameId): Promise<LevelDefinition[]> {
    return Array.from(this.levels.values())
      .filter((level) => level.gameId.equals(gameId))
      .sort((a, b) => a.levelNumber - b.levelNumber);
  }

  public async findByKey(gameId: GameId, levelNumber: number): Promise<LevelDefinition | null> {
    return this.levels.get(InMemoryLevelRepository.key(gameId, levelNumber)) ?? null;
  }

  public async save(level: LevelDefinition): Promise<void> {
    this.levels.set(InMemoryLevelRepository.key(level.gameId, level.levelNumber), level);
  }

  public async saveIfNotExists(level: LevelDefinition): Promise<boolean> {
    const key = InMemoryLevelRepository.key(level.gameId, level.levelNumber);
    if (this.levels.has(key)) {
      return false;
    }
    this.levels.set(key, level);
    return true;
  }
}
