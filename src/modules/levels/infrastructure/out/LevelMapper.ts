import { GameId } from '../../../../shared/core/domain';
import { Difficulty, LevelDefinition, LevelVersion } from '../../core/domain';
import { LevelOrmEntity } from './LevelOrmEntity';

export class LevelMapper {
  public static toDomain(orm: LevelOrmEntity): LevelDefinition {
    return LevelDefinition.rehydrate({
      gameId: GameId.of(orm.gameId),
      levelNumber: orm.levelNumber,
      difficulty: Difficulty.of(orm.difficulty),
      version: LevelVersion.of(orm.version),
      config: orm.config,
      updatedAt: orm.updatedAt instanceof Date ? orm.updatedAt : new Date(orm.updatedAt),
    });
  }

  public static toPersistence(level: LevelDefinition): LevelOrmEntity {
    const orm = new LevelOrmEntity();
    orm.gameId = level.gameId.value;
    orm.levelNumber = level.levelNumber;
    orm.difficulty = level.difficulty.value;
    orm.version = level.version.value;
    orm.config = level.config;
    orm.updatedAt = level.updatedAt;
    return orm;
  }
}
