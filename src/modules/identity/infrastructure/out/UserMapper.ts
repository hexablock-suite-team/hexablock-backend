import { UserId, UserRole } from '../../../../shared/core/domain';
import { Email, User, Username } from '../../core/domain';
import { UserOrmEntity } from './UserOrmEntity';

export class UserMapper {
  public static toPersistence(user: User): UserOrmEntity {
    const entity = new UserOrmEntity();
    entity.id = user.id.value;
    entity.username = user.username.value;
    entity.email = user.email.value;
    entity.passwordHash = user.passwordHash;
    entity.role = user.role.value;
    entity.createdAt = user.createdAt;
    return entity;
  }

  public static toDomain(entity: UserOrmEntity): User {
    return User.create({
      id: UserId.of(entity.id),
      username: Username.of(entity.username),
      email: Email.of(entity.email),
      passwordHash: entity.passwordHash,
      role: UserRole.of(entity.role),
      createdAt: new Date(entity.createdAt),
    });
  }
}
