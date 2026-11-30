import { ValidationDomainError } from '../errors/DomainError';

export class UserId {
  public readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(raw: string): UserId {
    const normalized = (raw ?? '').trim();
    if (!normalized || normalized.length > 64) {
      throw new ValidationDomainError('UserId must be a non-empty identifier up to 64 characters.');
    }
    return new UserId(normalized);
  }

  public equals(other: UserId): boolean {
    return this.value === other.value;
  }

  public toString(): string {
    return this.value;
  }
}
