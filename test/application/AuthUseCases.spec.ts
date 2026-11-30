import {
  DuplicateAccountError,
  Email,
  InvalidCredentialsError,
  ValidationDomainError,
} from '../../src/domain';
import { UserBuilder } from '../_support/builders/UserBuilder';
import { AuthTestHarness } from '../_support/harnesses/AuthTestHarness';

describe('Auth Use Cases (UC-012, UC-013, UC-014)', () => {
  it('should_create_player_account_with_hashed_password_and_issue_token_when_registration_is_valid', async () => {
    // Given
    const harness = new AuthTestHarness();

    // When
    const result = await harness.registerUser.execute({
      username: 'Ana_Player',
      email: 'Ana@Example.com',
      password: 'StrongPass123!',
    });

    // Then
    expect(result).toEqual({
      accessToken: 'fake-jwt-1-user-1',
      expiresInSeconds: 3600,
      user: {
        id: 'user-1',
        username: 'Ana_Player',
        email: 'ana@example.com',
        role: 'PLAYER',
      },
    });
    const stored = await harness.userRepo.findByEmail(Email.of('ana@example.com'));
    expect(stored).not.toBeNull();
    expect(stored?.passwordHash).toBe('hashed:StrongPass123!');
    expect(stored?.passwordHash).not.toBe('StrongPass123!');
  });

  it('should_reject_registration_when_email_already_exists_ignoring_case', async () => {
    // Given
    const harness = new AuthTestHarness();
    await harness.givenExistingUser(
      UserBuilder.aPlayer().withEmail('ana@example.com').withUsername('ana_one').build(),
    );

    // When / Then
    await expect(
      harness.registerUser.execute({
        username: 'ana_two',
        email: 'ANA@EXAMPLE.COM',
        password: 'StrongPass123!',
      }),
    ).rejects.toThrow(DuplicateAccountError);
    expect(harness.userRepo.count()).toBe(1);
  });

  it('should_reject_registration_when_username_already_exists_ignoring_case', async () => {
    // Given
    const harness = new AuthTestHarness();
    await harness.givenExistingUser(
      UserBuilder.aPlayer().withUsername('HexaChampion').withEmail('first@example.com').build(),
    );

    // When / Then
    await expect(
      harness.registerUser.execute({
        username: 'hexachampion',
        email: 'second@example.com',
        password: 'StrongPass123!',
      }),
    ).rejects.toThrow(DuplicateAccountError);
    expect(harness.userRepo.count()).toBe(1);
  });

  it('should_reject_registration_when_password_has_fewer_than_8_characters', async () => {
    // Given
    const harness = new AuthTestHarness();

    // When / Then
    await expect(
      harness.registerUser.execute({
        username: 'valid_user',
        email: 'valid@example.com',
        password: 'short7!',
      }),
    ).rejects.toThrow(ValidationDomainError);
    expect(harness.userRepo.count()).toBe(0);
  });

  it('should_authenticate_player_or_admin_when_valid_email_or_username_is_provided', async () => {
    // Given
    const harness = new AuthTestHarness();
    await harness.givenExistingUser(
      UserBuilder.aPlayer()
        .withId('player-1')
        .withUsername('AnaPlayer')
        .withEmail('ana@example.com')
        .withPasswordHash('hashed:PlayerSecret1!')
        .build(),
    );
    await harness.givenExistingUser(
      UserBuilder.anAdmin()
        .withId('admin-1')
        .withUsername('RootAdmin')
        .withEmail('admin@example.com')
        .withPasswordHash('hashed:AdminSecret1!')
        .build(),
    );

    // When
    const playerSession = await harness.loginUser.execute({
      identifier: 'ANA@EXAMPLE.COM',
      password: 'PlayerSecret1!',
    });
    const adminSession = await harness.loginUser.execute({
      identifier: 'rootadmin',
      password: 'AdminSecret1!',
    });

    // Then
    expect(playerSession.user.role).toBe('PLAYER');
    expect(playerSession.user.id).toBe('player-1');
    expect(adminSession.user.role).toBe('ADMIN');
    expect(adminSession.user.id).toBe('admin-1');
  });

  it('should_return_identical_generic_error_when_identifier_is_unknown_or_password_is_wrong', async () => {
    // Given
    const harness = new AuthTestHarness();
    await harness.givenExistingUser(
      UserBuilder.aPlayer()
        .withEmail('ana@example.com')
        .withPasswordHash('hashed:CorrectPass123!')
        .build(),
    );

    // When
    let unknownUserError: Error | undefined;
    let wrongPasswordError: Error | undefined;

    try {
      await harness.loginUser.execute({
        identifier: 'nobody@example.com',
        password: 'CorrectPass123!',
      });
    } catch (err) {
      unknownUserError = err as Error;
    }

    try {
      await harness.loginUser.execute({
        identifier: 'ana@example.com',
        password: 'WrongPassword999!',
      });
    } catch (err) {
      wrongPasswordError = err as Error;
    }

    // Then
    expect(unknownUserError).toBeInstanceOf(InvalidCredentialsError);
    expect(wrongPasswordError).toBeInstanceOf(InvalidCredentialsError);
    expect(unknownUserError?.message).toBe('Invalid credentials');
    expect(wrongPasswordError?.message).toBe(unknownUserError?.message);
  });

  it('should_return_logout_confirmation_with_clock_timestamp_when_logout_is_executed', async () => {
    // Given
    const harness = new AuthTestHarness();

    // When
    const result = await harness.logoutUser.execute();

    // Then
    expect(result).toEqual({
      loggedOut: true,
      timestamp: '2026-11-29T12:00:00.000Z',
    });
  });
});
