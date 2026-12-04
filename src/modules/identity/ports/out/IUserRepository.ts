import { UserId } from '../../../../shared/core/domain';
import { Email, User, Username } from '../../core/domain';

export interface IUserRepository {
  findById(id: UserId): Promise<User | null>;
  findByEmail(email: Email): Promise<User | null>;
  findByUsername(username: Username): Promise<User | null>;
  findByIdentifier(identifier: string): Promise<User | null>;
  save(user: User): Promise<void>;
}

export const USER_REPOSITORY_PORT = Symbol('IUserRepository');
