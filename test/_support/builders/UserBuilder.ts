import { Email, User, UserId, Username, UserRole, UserRoleLiteral } from '../../../src/domain';

export class UserBuilder {
  private id = 'user-1';
  private username = 'ana_player';
  private email = 'ana@example.com';
  private passwordHash = 'hashed:StrongPass123!';
  private role: UserRoleLiteral = 'PLAYER';
  private createdAt = new Date('2026-11-29T12:00:00.000Z');

  public static aPlayer(): UserBuilder {
    return new UserBuilder();
  }

  public static anAdmin(): UserBuilder {
    return new UserBuilder()
      .withRole('ADMIN')
      .withUsername('root_admin')
      .withEmail('admin@example.com');
  }

  public withId(id: string): this {
    this.id = id;
    return this;
  }

  public withUsername(username: string): this {
    this.username = username;
    return this;
  }

  public withEmail(email: string): this {
    this.email = email;
    return this;
  }

  public withPasswordHash(passwordHash: string): this {
    this.passwordHash = passwordHash;
    return this;
  }

  public withRole(role: UserRoleLiteral): this {
    this.role = role;
    return this;
  }

  public withCreatedAt(createdAt: Date): this {
    this.createdAt = createdAt;
    return this;
  }

  public build(): User {
    return User.create({
      id: UserId.of(this.id),
      username: Username.of(this.username),
      email: Email.of(this.email),
      passwordHash: this.passwordHash,
      role: UserRole.of(this.role),
      createdAt: this.createdAt,
    });
  }
}
