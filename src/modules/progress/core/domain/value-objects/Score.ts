import { ValidationDomainError } from '../../../../../shared/core/domain';

export class Score {
  public readonly value: number;

  private constructor(value: number) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(value: number): Score {
    if (!Number.isInteger(value) || value < 0) {
      throw new ValidationDomainError('Score must be a non-negative integer.');
    }
    return new Score(value);
  }

  public static zero(): Score {
    return new Score(0);
  }

  public isGreaterThan(other: Score): boolean {
    return this.value > other.value;
  }

  public equals(other: Score): boolean {
    return this.value === other.value;
  }
}
