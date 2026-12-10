import {
  GameId,
  GameVariantRegistry,
  InvalidLevelConfigError,
  VariantLevelConfig,
} from '../../../../../shared/core/domain';
import { Difficulty } from '../value-objects/Difficulty';
import { LevelVersion } from '../value-objects/LevelVersion';

export interface LevelDefinitionProps<TConfig extends VariantLevelConfig = VariantLevelConfig> {
  readonly gameId: GameId;
  readonly levelNumber: number;
  readonly difficulty: Difficulty;
  readonly version: LevelVersion;
  readonly config: TConfig;
  readonly updatedAt: Date;
}

/**
 * Bounded-generic `LevelDefinition` Aggregate Root (`RF-013`, `UC-019`, `ADR-0005`, `P0-4`, `P2-3`).
 * Generic over `TConfig extends VariantLevelConfig`; holds strongly-typed domain config VOs only.
 */
export class LevelDefinition<TConfig extends VariantLevelConfig = VariantLevelConfig> {
  public readonly gameId: GameId;
  public readonly levelNumber: number;
  public readonly difficulty: Difficulty;
  public readonly version: LevelVersion;
  public readonly config: TConfig;
  public readonly updatedAt: Date;

  private constructor(props: LevelDefinitionProps<TConfig>) {
    this.gameId = props.gameId;
    this.levelNumber = props.levelNumber;
    this.difficulty = props.difficulty;
    this.version = props.version;
    this.config = props.config;
    this.updatedAt = new Date(props.updatedAt.getTime());
    Object.freeze(this);
  }

  public static create<TConfig extends VariantLevelConfig = VariantLevelConfig>(
    props: LevelDefinitionProps<TConfig>,
    variantRegistry: GameVariantRegistry,
  ): LevelDefinition<TConfig> {
    variantRegistry.assertSupportsLevels(props.gameId);
    if (!Number.isInteger(props.levelNumber) || props.levelNumber < 1) {
      throw new InvalidLevelConfigError(
        `levelNumber must be an integer >= 1; received ${String(props.levelNumber)}.`,
      );
    }
    return new LevelDefinition<TConfig>(props);
  }

  public static rehydrate<TConfig extends VariantLevelConfig = VariantLevelConfig>(
    props: LevelDefinitionProps<TConfig>,
  ): LevelDefinition<TConfig> {
    if (!Number.isInteger(props.levelNumber) || props.levelNumber < 1) {
      throw new InvalidLevelConfigError(
        `levelNumber must be an integer >= 1; received ${String(props.levelNumber)}.`,
      );
    }
    return new LevelDefinition<TConfig>(props);
  }

  public update(
    params: {
      readonly difficulty: Difficulty;
      readonly config: TConfig;
      readonly updatedAt: Date;
    },
    variantRegistry: GameVariantRegistry,
  ): LevelDefinition<TConfig> {
    variantRegistry.assertSupportsLevels(this.gameId);
    return new LevelDefinition<TConfig>({
      gameId: this.gameId,
      levelNumber: this.levelNumber,
      difficulty: params.difficulty,
      version: this.version.increment(),
      config: params.config,
      updatedAt: params.updatedAt,
    });
  }
}
