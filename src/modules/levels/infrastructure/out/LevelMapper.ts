import { GameId, GameVariantRegistry, VariantLevelConfig } from '../../../../shared/core/domain';
import { Difficulty, LevelDefinition, LevelVersion } from '../../core/domain';
import { LevelOrmEntity } from './LevelOrmEntity';

export class LevelMapper {
  public static toDomain(
    orm: LevelOrmEntity,
    variantRegistry: GameVariantRegistry,
  ): LevelDefinition<VariantLevelConfig> {
    const gameId = GameId.of(orm.gameId);
    const parser = variantRegistry.getRequiredLevelConfigParser(gameId);
    return LevelDefinition.rehydrate({
      gameId,
      levelNumber: orm.levelNumber,
      difficulty: Difficulty.of(orm.difficulty),
      version: LevelVersion.of(orm.version),
      config: parser.parse(orm.config),
      updatedAt: orm.updatedAt instanceof Date ? orm.updatedAt : new Date(orm.updatedAt),
    });
  }

  public static toPersistence(
    level: LevelDefinition<VariantLevelConfig>,
    variantRegistry: GameVariantRegistry,
  ): LevelOrmEntity {
    const parser = variantRegistry.getRequiredLevelConfigParser(level.gameId);
    const orm = new LevelOrmEntity();
    orm.gameId = level.gameId.value;
    orm.levelNumber = level.levelNumber;
    orm.difficulty = level.difficulty.value;
    orm.version = level.version.value;
    orm.config = parser.toJSON(level.config);
    orm.updatedAt = level.updatedAt;
    return orm;
  }
}
