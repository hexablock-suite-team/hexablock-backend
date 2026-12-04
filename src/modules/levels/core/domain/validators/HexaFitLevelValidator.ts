import { ILevelConfigValidator } from '../../../../../shared/core/domain';
import { FitLevelConfig } from '../value-objects/FitLevelConfig';

/**
 * Pure-domain `hexa_fit` level config validator (`BR-019-3`, `ADR-0003`, `ADR-0005`).
 */
export class HexaFitLevelValidator implements ILevelConfigValidator {
  public validate(config: unknown): void {
    FitLevelConfig.fromRaw(config);
  }
}
