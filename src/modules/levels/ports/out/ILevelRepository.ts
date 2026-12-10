import { GameId, VariantLevelConfig } from '../../../../shared/core/domain';
import { LevelDefinition } from '../../core/domain';

export const LEVEL_REPOSITORY_PORT = Symbol('LEVEL_REPOSITORY_PORT');
export const LEVELS_VARIANT_REGISTRY = Symbol('LEVELS_VARIANT_REGISTRY');

export interface ILevelRepository {
  findByGameIdOrdered(gameId: GameId): Promise<LevelDefinition<VariantLevelConfig>[]>;
  findByKey(
    gameId: GameId,
    levelNumber: number,
  ): Promise<LevelDefinition<VariantLevelConfig> | null>;
  save(level: LevelDefinition<VariantLevelConfig>): Promise<void>;
  saveIfNotExists(level: LevelDefinition<VariantLevelConfig>): Promise<boolean>;
}
