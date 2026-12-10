import { ILevelConfigParser } from '../../../../../shared/core/domain';
import { FitLevelConfig } from '../value-objects/FitLevelConfig';

/**
 * Pure-domain `hexa_fit` level config parser/serializer (`BR-019-3`, `ADR-0003`, `ADR-0005`).
 */
export class HexaFitLevelConfigParser implements ILevelConfigParser<FitLevelConfig> {
  public parse(raw: unknown): FitLevelConfig {
    return FitLevelConfig.fromRaw(raw);
  }

  public toJSON(config: FitLevelConfig): Record<string, unknown> {
    return config.toJSON();
  }
}
