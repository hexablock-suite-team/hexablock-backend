import { ValidationDomainError } from '../errors/DomainError';
import { Email } from '../value-objects/Email';
import { UserId } from '../value-objects/UserId';
import { Username } from '../value-objects/Username';
import { UserRole } from '../value-objects/UserRole';

export interface UserProps {
  readonly id: UserId;
  readonly username: Username;
  readonly email: Email;
  readonly passwordHash: string;
  readonly role: UserRole;
  readonly createdAt: Date;
}

/**
 * Immutable authenticated PlayerAccount / Administrator identity (`UC-012`, `UC-013`).
 */
export class User {
  public readonly id: UserId;
  public readonly username: Username;
  public readonly email: Email;
  public readonly passwordHash: string;
  public readonly role: UserRole;
  private readonly createdAtMs: number;

  private constructor(props: UserProps) {
    if (!props.passwordHash || props.passwordHash.trim().length === 0) {
      throw new ValidationDomainError('Password hash cannot be empty.');
    }
    const timestamp = props.createdAt.getTime();
    if (Number.isNaN(timestamp)) {
      throw new ValidationDomainError('User createdAt must be a valid Date.');
    }

    this.id = props.id;
    this.username = props.username;
    this.email = props.email;
    this.passwordHash = props.passwordHash;
    this.role = props.role;
    this.createdAtMs = timestamp;
    Object.freeze(this);
  }

  public static create(props: UserProps): User {
    return new User(props);
  }

  public get createdAt(): Date {
    return new Date(this.createdAtMs);
  }

  /**
   * BR-012-2: Never expose `passwordHash` when serialized to JSON or logs.
   */
  public toJSON(): {
    id: string;
    username: string;
    email: string;
    role: string;
    createdAt: string;
  } {
    return {
      id: this.id.value,
      username: this.username.value,
      email: this.email.value,
      role: this.role.value,
      createdAt: this.createdAt.toISOString(),
    };
  }
}
