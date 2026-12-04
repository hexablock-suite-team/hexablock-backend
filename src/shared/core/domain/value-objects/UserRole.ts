import { ValidationDomainError } from '../errors/DomainError';

export const USER_ROLES = ['PLAYER', 'ADMIN'] as const;

export type UserRoleLiteral = (typeof USER_ROLES)[number];

export class UserRole {
  public static readonly PLAYER = new UserRole('PLAYER');
  public static readonly ADMIN = new UserRole('ADMIN');

  private static readonly SUPPORTED: ReadonlySet<string> = new Set<string>(USER_ROLES);

  public readonly value: UserRoleLiteral;

  private constructor(value: UserRoleLiteral) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(raw: string): UserRole {
    const normalized = (raw ?? '').trim().toUpperCase();
    if (!UserRole.SUPPORTED.has(normalized)) {
      throw new ValidationDomainError(
        `Invalid user role '${raw ?? ''}'. Supported roles: PLAYER, ADMIN.`,
      );
    }
    return normalized === 'ADMIN' ? UserRole.ADMIN : UserRole.PLAYER;
  }

  public isAdmin(): boolean {
    return this.value === 'ADMIN';
  }

  public equals(other: UserRole): boolean {
    return this.value === other.value;
  }

  public toString(): string {
    return this.value;
  }
}
