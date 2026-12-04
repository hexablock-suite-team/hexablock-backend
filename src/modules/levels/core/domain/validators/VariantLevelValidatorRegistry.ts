import { GameId, GameVariantRegistry } from '../../../../../shared/core/domain';
import { HexaFitLevelValidator } from './HexaFitLevelValidator';

/**
 * Builds the `GameVariantRegistry` for the `levels` bounded context with
 * variant-specific `ILevelConfigValidator` implementations registered polymorphically.
 */
export function createLevelsVariantRegistry(): GameVariantRegistry {
  const base = GameVariantRegistry.createDefault();
  const fitDescriptor = base.getDescriptor(GameId.HEXA_FIT);
  return base.withVariant({
    ...fitDescriptor,
    levelConfigValidator: new HexaFitLevelValidator(),
  });
}
