export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNSUPPORTED_GAME_ID',
  'UNSUPPORTED_VARIANT_OPERATION',
  'INVALID_LEVEL_AREA',
  'INVALID_LEVEL_CONFIG',
  'INVALID_CREDENTIALS',
  'SESSION_EXPIRED_OR_INVALID',
  'UNAUTHORIZED',
  'FORBIDDEN_ROLE',
  'LEVEL_NOT_FOUND',
  'RESOURCE_NOT_FOUND',
  'DUPLICATE_ACCOUNT',
  'DUPLICATE_LEVEL_NUMBER',
  'DUPLICATE_LEVEL_ID',
  'RATE_LIMIT_EXCEEDED',
  'INTERNAL_SERVER_ERROR',
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export class DomainError extends Error {
  public readonly code: ErrorCode;

  constructor(code: ErrorCode, message: string) {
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

export class UnsupportedVariantOperationError extends DomainError {
  constructor(message: string) {
    super('UNSUPPORTED_VARIANT_OPERATION', message);
  }
}

export class InvalidLevelAreaError extends DomainError {
  constructor(pieceAreaSum: number, figureArea: number) {
    super(
      'INVALID_LEVEL_AREA',
      `Invalid level geometry: sum of piece cell counts (${pieceAreaSum}) must equal target figure cell count (${figureArea}).`,
    );
  }
}

export class InvalidLevelConfigError extends DomainError {
  constructor(message: string) {
    super('INVALID_LEVEL_CONFIG', message);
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

export class UnauthorizedDomainError extends DomainError {
  constructor(message = 'Authentication is required.') {
    super('UNAUTHORIZED', message);
  }
}

export class ForbiddenRoleError extends DomainError {
  constructor(message = 'Insufficient permissions for this operation.') {
    super('FORBIDDEN_ROLE', message);
  }
}

export class LevelNotFoundError extends DomainError {
  constructor(gameId: string, levelNumber: number) {
    super('LEVEL_NOT_FOUND', `Level ${levelNumber} for variant '${gameId}' was not found.`);
  }
}

export class ResourceNotFoundError extends DomainError {
  constructor(message = 'Requested resource was not found.') {
    super('RESOURCE_NOT_FOUND', message);
  }
}

export class DuplicateAccountError extends DomainError {
  constructor(message = 'An account with the given email or username already exists.') {
    super('DUPLICATE_ACCOUNT', message);
  }
}

export class DuplicateLevelNumberError extends DomainError {
  constructor(gameId: string, levelNumber: number) {
    super('DUPLICATE_LEVEL_NUMBER', `Level ${levelNumber} already exists for variant '${gameId}'.`);
  }
}

export class DuplicateLevelIdError extends DomainError {
  constructor(gameId: string, levelId: string) {
    super(
      'DUPLICATE_LEVEL_ID',
      `Level id '${levelId}' is already used by another level of variant '${gameId}'.`,
    );
  }
}
