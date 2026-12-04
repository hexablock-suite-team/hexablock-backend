import { Email, User, Username } from '../../../src/modules/identity/core/domain';
import { UserId, UserRole, UserRoleLiteral } from '../../../src/shared/core/domain';

export interface UserMotherOverrides {
  readonly id?: string;
  readonly username?: string;
  readonly email?: string;
  readonly passwordHash?: string;
  readonly role?: UserRoleLiteral;
  readonly createdAt?: Date;
}

/**
 * Level-3 Object Mother for the `User` (`PlayerAccount`) Aggregate Root (`ADR-0007`).
 */
export class UserMother {
  public static player(overrides: UserMotherOverrides = {}): User {
    return User.create({
      id: UserId.of(overrides.id ?? '00000000-0000-4000-8000-000000000001'),
      username: Username.of(overrides.username ?? 'ana_player'),
      email: Email.of(overrides.email ?? 'ana@example.com'),
      passwordHash: overrides.passwordHash ?? 'hashed:StrongPass123!',
      role: UserRole.of(overrides.role ?? 'PLAYER'),
      createdAt: overrides.createdAt ?? new Date('2026-11-29T12:00:00.000Z'),
    });
  }

  public static admin(overrides: UserMotherOverrides = {}): User {
    return User.create({
      id: UserId.of(overrides.id ?? '00000000-0000-4000-8000-000000000099'),
      username: Username.of(overrides.username ?? 'root_admin'),
      email: Email.of(overrides.email ?? 'admin@example.com'),
      passwordHash: overrides.passwordHash ?? 'hashed:AdminSecret123!',
      role: UserRole.of(overrides.role ?? 'ADMIN'),
      createdAt: overrides.createdAt ?? new Date('2026-11-29T12:00:00.000Z'),
    });
  }
}
