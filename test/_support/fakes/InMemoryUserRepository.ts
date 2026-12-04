import { Email, User, Username } from '../../../src/modules/identity/core/domain';
import { IUserRepository } from '../../../src/modules/identity/ports/out';
import { DuplicateAccountError, UserId } from '../../../src/shared/core/domain';

export class InMemoryUserRepository implements IUserRepository {
  private readonly usersById = new Map<string, User>();

  public async findById(id: UserId): Promise<User | null> {
    return this.usersById.get(id.value) ?? null;
  }

  public async findByEmail(email: Email): Promise<User | null> {
    for (const user of this.usersById.values()) {
      if (user.email.equals(email)) {
        return user;
      }
    }
    return null;
  }

  public async findByUsername(username: Username): Promise<User | null> {
    for (const user of this.usersById.values()) {
      if (user.username.equals(username)) {
        return user;
      }
    }
    return null;
  }

  public async findByIdentifier(identifier: string): Promise<User | null> {
    const normalized = identifier.trim().toLowerCase();
    for (const user of this.usersById.values()) {
      if (user.email.value === normalized || user.username.normalizedLower() === normalized) {
        return user;
      }
    }
    return null;
  }

  public async save(user: User): Promise<void> {
    for (const existing of this.usersById.values()) {
      if (existing.id.value !== user.id.value) {
        if (existing.email.equals(user.email) || existing.username.equals(user.username)) {
          throw new DuplicateAccountError();
        }
      }
    }
    this.usersById.set(user.id.value, user);
  }

  public count(): number {
    return this.usersById.size;
  }
}
