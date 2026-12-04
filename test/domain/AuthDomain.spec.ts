import { Email, Username } from '../../src/modules/identity/core/domain';
import {
  DuplicateLevelNumberError,
  ERROR_CODES,
  InvalidLevelAreaError,
  InvalidLevelConfigError,
  LevelNotFoundError,
  ResourceNotFoundError,
  UnauthorizedDomainError,
  UnsupportedVariantOperationError,
  UserId,
  UserRole,
  ValidationDomainError,
} from '../../src/shared/core/domain';
import { UserMother } from '../_support/mothers/UserMother';

describe('Auth Domain Entities, Value Objects, and Closed Error Catalog', () => {
  it('should_normalize_email_to_lowercase_and_trim_whitespace_when_valid_email_is_given', () => {
    // Given
    const rawEmail = '  Ana.Player@Example.COM  ';

    // When
    const email = Email.of(rawEmail);

    // Then
    expect(email.value).toBe('ana.player@example.com');
    expect(email.equals(Email.of('ana.player@example.com'))).toBe(true);
  });

  it('should_reject_email_when_format_is_invalid_or_empty', () => {
    // Given
    const invalidInputs = ['', '   ', 'not-an-email', 'missing-domain@', '@missing-local.com'];

    // When
    const attempts = invalidInputs.map((candidate) => () => Email.of(candidate));

    // Then
    for (const attempt of attempts) {
      expect(attempt).toThrow(ValidationDomainError);
    }
  });

  it('should_create_username_and_compare_case_insensitively_when_characters_are_valid', () => {
    // Given
    const rawFirst = 'Ana_Player.01';
    const rawSecond = 'ana_player.01';

    // When
    const first = Username.of(rawFirst);
    const second = Username.of(rawSecond);

    // Then
    expect(first.value).toBe('Ana_Player.01');
    expect(first.equals(second)).toBe(true);
  });

  it('should_reject_username_when_too_short_or_containing_invalid_symbols', () => {
    // Given
    const invalidUsernames = ['ab', 'has spaces', 'bad$symbol', 'a'.repeat(33)];

    // When
    const attempts = invalidUsernames.map((candidate) => () => Username.of(candidate));

    // Then
    for (const attempt of attempts) {
      expect(attempt).toThrow(ValidationDomainError);
    }
  });

  it('should_parse_player_and_admin_roles_when_valid_role_is_provided', () => {
    // Given
    const rawPlayer = 'player';
    const rawAdmin = 'ADMIN';

    // When
    const playerRole = UserRole.of(rawPlayer);
    const adminRole = UserRole.of(rawAdmin);

    // Then
    expect(playerRole.equals(UserRole.PLAYER)).toBe(true);
    expect(playerRole.isAdmin()).toBe(false);
    expect(adminRole.equals(UserRole.ADMIN)).toBe(true);
    expect(adminRole.isAdmin()).toBe(true);
    expect(() => UserRole.of('MODERATOR')).toThrow(ValidationDomainError);
  });

  it('should_omit_password_hash_and_preserve_immutability_when_user_is_serialized', () => {
    // Given
    const initialDate = new Date('2026-11-29T12:00:00.000Z');
    const user = UserMother.player({
      id: '00000000-0000-4000-8000-000000000042',
      username: 'AnaHexa',
      email: 'ANA@example.com',
      passwordHash: 'hashed-secret',
      createdAt: initialDate,
    });

    // When
    initialDate.setUTCFullYear(2000);
    const serialized = user.toJSON() as Record<string, unknown>;

    // Then
    expect(user.id.equals(UserId.of('00000000-0000-4000-8000-000000000042'))).toBe(true);
    expect(user.email.value).toBe('ana@example.com');
    expect(user.createdAt.toISOString()).toBe('2026-11-29T12:00:00.000Z');
    expect(serialized).toEqual({
      id: '00000000-0000-4000-8000-000000000042',
      username: 'AnaHexa',
      email: 'ana@example.com',
      role: 'PLAYER',
      createdAt: '2026-11-29T12:00:00.000Z',
    });
    expect(serialized.passwordHash).toBeUndefined();
    expect(Object.isFrozen(user)).toBe(true);
  });

  it('should_assign_closed_catalog_codes_when_domain_errors_are_instantiated', () => {
    // Given
    const errors = [
      new UnsupportedVariantOperationError('levelRecords not supported on endless variant'),
      new InvalidLevelAreaError(6, 5),
      new InvalidLevelConfigError('duplicate axial coords'),
      new UnauthorizedDomainError(),
      new LevelNotFoundError('hexa_fit', 99),
      new ResourceNotFoundError('Resource missing'),
      new DuplicateLevelNumberError('hexa_fit', 1),
    ];

    // When
    const codes = errors.map((err) => err.code);

    // Then
    for (const code of codes) {
      expect(ERROR_CODES).toContain(code);
    }
  });
});
