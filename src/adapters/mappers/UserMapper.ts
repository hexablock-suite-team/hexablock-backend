import { AuthenticatedUserView } from '../../application';
import { Email, User, UserId, Username, UserRole, UserRoleLiteral } from '../../domain';

export interface UserPersistenceRecord {
  readonly id: string;
  readonly username: string;
  readonly usernameLower: string;
  readonly email: string;
  readonly passwordHash: string;
  readonly role: UserRoleLiteral;
  readonly createdAtIso: string;
}

export class UserMapper {
  public static toPersistence(user: User): UserPersistenceRecord {
    return {
      id: user.id.value,
      username: user.username.value,
      usernameLower: user.username.normalizedLower(),
      email: user.email.value,
      passwordHash: user.passwordHash,
      role: user.role.value,
      createdAtIso: user.createdAt.toISOString(),
    };
  }

  public static toDomain(record: UserPersistenceRecord): User {
    return User.create({
      id: UserId.of(record.id),
      username: Username.of(record.username),
      email: Email.of(record.email),
      passwordHash: record.passwordHash,
      role: UserRole.of(record.role),
      createdAt: new Date(record.createdAtIso),
    });
  }

  public static toPublicView(user: User): AuthenticatedUserView {
    return {
      id: user.id.value,
      username: user.username.value,
      email: user.email.value,
      role: user.role.value,
    };
  }
}
