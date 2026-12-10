import { GameId, GameVariantRegistry } from '../../../../../shared/core/domain';
import { FitLevelConfig } from '../value-objects/FitLevelConfig';
import { HexaFitLevelConfigParser } from './HexaFitLevelConfigParser';

/**
 * Builds the `GameVariantRegistry` for the `levels` bounded context with
 * variant-specific `ILevelConfigParser` implementations registered polymorphically.
 */
export function createLevelsVariantRegistry(): GameVariantRegistry {
  const base = GameVariantRegistry.createDefault();
  const fitDescriptor = base.getDescriptor(GameId.HEXA_FIT);
  return base.withVariant<FitLevelConfig>({
    gameId: fitDescriptor.gameId,
    mode: fitDescriptor.mode,
    supportsLevels: fitDescriptor.supportsLevels,
    supportsPerLevelLeaderboard: fitDescriptor.supportsPerLevelLeaderboard,
    levelConfigParser: new HexaFitLevelConfigParser(),
  });
}
