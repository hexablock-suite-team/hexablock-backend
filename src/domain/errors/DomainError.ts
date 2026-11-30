export class DomainError extends Error {
  public readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ValidationDomainError extends DomainError {
  constructor(message: string) {
    super('VALIDATION_ERROR', message);
  }
}

export class UnsupportedGameIdError extends DomainError {
  constructor(rawGameId: string) {
    super(
      'UNSUPPORTED_GAME_ID',
      `Unsupported or invalid gameId '${rawGameId}'. Supported variants: hexa_lines, hexa_fit, hexa_merge.`,
    );
  }
}

export class DuplicateAccountError extends DomainError {
  constructor(message = 'An account with the given email or username already exists.') {
    super('DUPLICATE_ACCOUNT', message);
  }
}

export class InvalidCredentialsError extends DomainError {
  constructor() {
    // BR-013-3: Never reveal whether the identifier exists or the password was wrong.
    super('INVALID_CREDENTIALS', 'Invalid credentials');
  }
}

export class InvalidOrExpiredSessionError extends DomainError {
  constructor(message = 'Session is invalid or has expired.') {
    super('SESSION_EXPIRED_OR_INVALID', message);
  }
}

export class ForbiddenRoleError extends DomainError {
  constructor(message = 'Insufficient permissions for this operation.') {
    super('FORBIDDEN_ROLE', message);
  }
}
