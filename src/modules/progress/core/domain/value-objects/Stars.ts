import { ValidationDomainError } from '../../../../../shared/core/domain';

export class Stars {
  public readonly value: number;

  private constructor(value: number) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(value: number): Stars {
    if (!Number.isInteger(value) || value < 1 || value > 3) {
      throw new ValidationDomainError('Stars must be an integer between 1 and 3.');
    }
    return new Stars(value);
  }

  public max(other: Stars): Stars {
    return this.value >= other.value ? this : other;
  }

  public equals(other: Stars): boolean {
    return this.value === other.value;
  }
}
