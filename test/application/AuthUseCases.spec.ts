import {
  DuplicateAccountError,
  InvalidCredentialsError,
  ValidationDomainError,
} from '../../src/shared/core/domain';
import { AuthTestingApi } from '../_support/api/AuthTestingApi';

describe('Auth Use Cases — Living Specification (UC-012, UC-013, UC-014)', () => {
  it('should_create_player_account_with_hashed_password_and_24h_jwt_when_registration_is_valid', async () => {
    // Given
    const api = new AuthTestingApi();

    // When
    await api.whenRegistering({
      username: 'Ana_Player',
      email: 'Ana@Example.com',
      password: 'StrongPass123!',
    });

    // Then
    api.thenSessionShouldMatch({
      id: '00000000-0000-4000-8000-000000000001',
      username: 'Ana_Player',
      email: 'ana@example.com',
      role: 'PLAYER',
      expiresInSeconds: 86400,
    });
    await api.thenStoredPasswordShouldBeHashed('ana@example.com', 'StrongPass123!');
  });

  it('should_reject_registration_when_email_already_exists_ignoring_case', async () => {
    // Given
    const api = await new AuthTestingApi().givenRegisteredPlayer({
      email: 'ana@example.com',
      username: 'ana_one',
    });

    // When
    await api.whenRegistering({
      username: 'ana_two',
      email: 'ANA@EXAMPLE.COM',
      password: 'StrongPass123!',
    });

    // Then
    api.thenShouldHaveFailedWith(DuplicateAccountError);
    api.thenAccountCountShouldBe(1);
  });

  it('should_reject_registration_when_username_already_exists_ignoring_case', async () => {
    // Given
    const api = await new AuthTestingApi().givenRegisteredPlayer({
      username: 'HexaChampion',
      email: 'first@example.com',
    });

    // When
    await api.whenRegistering({
      username: 'hexachampion',
      email: 'second@example.com',
      password: 'StrongPass123!',
    });

    // Then
    api.thenShouldHaveFailedWith(DuplicateAccountError);
    api.thenAccountCountShouldBe(1);
  });

  it('should_reject_registration_when_password_has_fewer_than_8_characters', async () => {
    // Given
    const api = new AuthTestingApi();

    // When
    await api.whenRegistering({
      username: 'valid_user',
      email: 'valid@example.com',
      password: 'short7!',
    });

    // Then
    api.thenShouldHaveFailedWith(ValidationDomainError);
    api.thenAccountCountShouldBe(0);
  });

  it('should_authenticate_player_or_admin_when_valid_email_or_username_is_provided', async () => {
    // Given
    const api = new AuthTestingApi();
    await api.givenRegisteredPlayer({
      id: '00000000-0000-4000-8000-000000000010',
      username: 'AnaPlayer',
      email: 'ana@example.com',
      plainPassword: 'PlayerSecret1!',
    });
    await api.givenRegisteredAdmin({
      id: '00000000-0000-4000-8000-000000000020',
      username: 'RootAdmin',
      email: 'admin@example.com',
      plainPassword: 'AdminSecret1!',
    });

    // When
    const playerSession = await api.whenLoggingIn({
      identifier: 'ANA@EXAMPLE.COM',
      password: 'PlayerSecret1!',
    });
    const adminSession = await api.whenLoggingIn({
      identifier: 'rootadmin',
      password: 'AdminSecret1!',
    });

    // Then
    expect(playerSession?.user.role).toBe('PLAYER');
    expect(playerSession?.user.id).toBe('00000000-0000-4000-8000-000000000010');
    expect(playerSession?.expiresInSeconds).toBe(86400);
    expect(adminSession?.user.role).toBe('ADMIN');
    expect(adminSession?.user.id).toBe('00000000-0000-4000-8000-000000000020');
  });

  it('should_return_identical_generic_error_when_identifier_is_unknown_or_password_is_wrong', async () => {
    // Given
    const api = await new AuthTestingApi().givenRegisteredPlayer({
      email: 'ana@example.com',
      plainPassword: 'CorrectPass123!',
    });

    // When
    await api.whenLoggingIn({
      identifier: 'nobody@example.com',
      password: 'CorrectPass123!',
    });
    await api.whenLoggingIn({
      identifier: 'ana@example.com',
      password: 'WrongPassword999!',
    });

    // Then
    api.thenAllFailuresShouldBeIdentical(InvalidCredentialsError, 2, 'Invalid credentials');
  });

  it('should_return_logout_confirmation_with_clock_timestamp_when_logout_is_executed', async () => {
    // Given
    const api = new AuthTestingApi();

    // When
    await api.whenLoggingOut('00000000-0000-4000-8000-000000000001');

    // Then
    api.thenLogoutShouldBeConfirmedAt('2026-11-29T12:00:00.000Z');
  });
});
