import { ValidationDomainError } from '../../../../../shared/core/domain';

export class LevelNumber {
  public readonly value: number;

  private constructor(value: number) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(value: number): LevelNumber {
    if (!Number.isInteger(value) || value < 1) {
      throw new ValidationDomainError('LevelNumber must be a positive integer (>= 1).');
    }
    return new LevelNumber(value);
  }

  public equals(other: LevelNumber): boolean {
    return this.value === other.value;
  }
}
