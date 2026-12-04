import { ValidationDomainError } from '../../../../../shared/core/domain';

const USERNAME_PATTERN = /^[a-zA-Z0-9_.-]+$/;
const MIN_USERNAME_LENGTH = 3;
const MAX_USERNAME_LENGTH = 32;

export class Username {
  public readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(raw: string): Username {
    const normalized = (raw ?? '').trim();
    if (
      normalized.length < MIN_USERNAME_LENGTH ||
      normalized.length > MAX_USERNAME_LENGTH ||
      !USERNAME_PATTERN.test(normalized)
    ) {
      throw new ValidationDomainError(
        'Username must be 3 to 32 characters and contain only letters, digits, underscores, dots, or hyphens.',
      );
    }
    return new Username(normalized);
  }

  public normalizedLower(): string {
    return this.value.toLowerCase();
  }

  public equals(other: Username): boolean {
    return this.normalizedLower() === other.normalizedLower();
  }

  public toString(): string {
    return this.value;
  }
}
