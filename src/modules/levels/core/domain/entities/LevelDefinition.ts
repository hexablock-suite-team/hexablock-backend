import {
  ActiveGameIdLiteral,
  GameId,
  GameVariantRegistry,
  InvalidLevelConfigError,
} from '../../../../../shared/core/domain';
import { Difficulty, DifficultyLiteral } from '../value-objects/Difficulty';
import { LevelVersion } from '../value-objects/LevelVersion';

export interface LevelDefinitionProps {
  readonly gameId: GameId;
  readonly levelNumber: number;
  readonly difficulty: Difficulty;
  readonly version: LevelVersion;
  readonly config: Record<string, unknown>;
  readonly updatedAt: Date;
}

export interface LevelDefinitionSnapshot {
  readonly gameId: ActiveGameIdLiteral;
  readonly levelNumber: number;
  readonly difficulty: DifficultyLiteral;
  readonly version: number;
  readonly config: Record<string, unknown>;
}

/**
 * `LevelDefinition` Aggregate Root (`RF-013`, `UC-019`, `ADR-0005`).
 * Generic over `GameId`; variant-specific `config` validation is delegated to
 * the `ILevelConfigValidator` registered in `GameVariantRegistry`.
 */
export class LevelDefinition {
  public readonly gameId: GameId;
  public readonly levelNumber: number;
  public readonly difficulty: Difficulty;
  public readonly version: LevelVersion;
  public readonly config: Record<string, unknown>;
  public readonly updatedAt: Date;

  private constructor(props: LevelDefinitionProps) {
    this.gameId = props.gameId;
    this.levelNumber = props.levelNumber;
    this.difficulty = props.difficulty;
    this.version = props.version;
    this.config = props.config;
    this.updatedAt = new Date(props.updatedAt.getTime());
    Object.freeze(this);
  }

  public static create(
    props: LevelDefinitionProps,
    variantRegistry: GameVariantRegistry,
  ): LevelDefinition {
    const descriptor = variantRegistry.assertSupportsLevels(props.gameId);
    if (!Number.isInteger(props.levelNumber) || props.levelNumber < 1) {
      throw new InvalidLevelConfigError(
        `levelNumber must be an integer >= 1; received ${String(props.levelNumber)}.`,
      );
    }
    descriptor.levelConfigValidator?.validate(props.config);
    return new LevelDefinition(props);
  }

  public static rehydrate(props: LevelDefinitionProps): LevelDefinition {
    if (!Number.isInteger(props.levelNumber) || props.levelNumber < 1) {
      throw new InvalidLevelConfigError(
        `levelNumber must be an integer >= 1; received ${String(props.levelNumber)}.`,
      );
    }
    return new LevelDefinition(props);
  }

  public update(
    params: {
      readonly difficulty: Difficulty;
      readonly config: Record<string, unknown>;
      readonly updatedAt: Date;
    },
    variantRegistry: GameVariantRegistry,
  ): LevelDefinition {
    const descriptor = variantRegistry.assertSupportsLevels(this.gameId);
    descriptor.levelConfigValidator?.validate(params.config);
    return new LevelDefinition({
      gameId: this.gameId,
      levelNumber: this.levelNumber,
      difficulty: params.difficulty,
      version: this.version.increment(),
      config: params.config,
      updatedAt: params.updatedAt,
    });
  }

  public toSnapshot(): LevelDefinitionSnapshot {
    return {
      gameId: this.gameId.value,
      levelNumber: this.levelNumber,
      difficulty: this.difficulty.value,
      version: this.version.value,
      config: this.config,
    };
  }
}
