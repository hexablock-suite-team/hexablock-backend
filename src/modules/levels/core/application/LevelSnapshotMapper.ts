import { ILevelConfigParser, VariantLevelConfig } from '../../../../shared/core/domain';
import { LevelDefinitionSnapshot } from '../../ports/in';
import { LevelDefinition } from '../domain';

export function toLevelDefinitionSnapshot<TConfig extends VariantLevelConfig>(
  level: LevelDefinition<TConfig>,
  parser: ILevelConfigParser<TConfig>,
): LevelDefinitionSnapshot {
  return {
    gameId: level.gameId.value,
    levelNumber: level.levelNumber,
    difficulty: level.difficulty.value,
    version: level.version.value,
    config: parser.toJSON(level.config),
  };
}
