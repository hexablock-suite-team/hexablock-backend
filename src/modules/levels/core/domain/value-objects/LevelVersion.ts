import { InvalidLevelConfigError } from '../../../../../shared/core/domain';

/**
 * Positive integer level definition version (`>= 1`).
 */
export class LevelVersion {
  public readonly value: number;

  private constructor(value: number) {
    this.value = value;
    Object.freeze(this);
  }

  public static initial(): LevelVersion {
    return new LevelVersion(1);
  }

  public static of(value: number): LevelVersion {
    if (!Number.isInteger(value) || value < 1) {
      throw new InvalidLevelConfigError(
        `Level version must be an integer >= 1; received ${String(value)}.`,
      );
    }
    return new LevelVersion(value);
  }

  public increment(): LevelVersion {
    return new LevelVersion(this.value + 1);
  }

  public equals(other: LevelVersion): boolean {
    return this.value === other.value;
  }
}
