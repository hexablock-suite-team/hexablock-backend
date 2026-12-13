import {
  LoginUserUseCase,
  LogoutUserUseCase,
  RegisterUserUseCase,
} from '../../../src/modules/identity/core/application';
import { Email } from '../../../src/modules/identity/core/domain';
import {
  AuthSessionResult,
  ILoginUserUseCase,
  ILogoutUserUseCase,
  IRegisterUserUseCase,
  LoginUserCommand,
  LogoutUserResult,
  RegisterUserCommand,
} from '../../../src/modules/identity/ports/in';
import { UserRoleLiteral } from '../../../src/shared/core/domain';
import { FakePasswordHasher } from '../fakes/FakePasswordHasher';
import { FakeTokenService } from '../fakes/FakeTokenService';
import { FixedClock } from '../fakes/FixedClock';
import { InMemoryUserRepository } from '../fakes/InMemoryUserRepository';
import { SequentialIdGenerator } from '../fakes/SequentialIdGenerator';
import { UserMother, UserMotherOverrides } from '../mothers/UserMother';

/**
 * Level-2 Testing API for Identity Driving Ports (`IRegisterUserUseCase`,
 * `ILoginUserUseCase`, `ILogoutUserUseCase`) backed by `InMemoryUserRepository` (`ADR-0007`).
 */
export class AuthTestingApi {
  private readonly userRepository = new InMemoryUserRepository();
  private readonly passwordHasher = new FakePasswordHasher();
  private readonly tokenService = new FakeTokenService(86400);
  private readonly idGenerator = new SequentialIdGenerator();
  private readonly clock = new FixedClock(['2026-11-29T12:00:00.000Z']);

  private readonly registerUseCase: IRegisterUserUseCase;
  private readonly loginUseCase: ILoginUserUseCase;
  private readonly logoutUseCase: ILogoutUserUseCase;

  private lastSession: AuthSessionResult | null = null;
  private lastLogout: LogoutUserResult | null = null;
  private caughtErrors: Error[] = [];

  constructor() {
    this.registerUseCase = new RegisterUserUseCase(
      this.userRepository,
      this.passwordHasher,
      this.tokenService,
      this.idGenerator,
      this.clock,
    );
    this.loginUseCase = new LoginUserUseCase(
      this.userRepository,
      this.passwordHasher,
      this.tokenService,
      this.clock,
    );
    this.logoutUseCase = new LogoutUserUseCase(this.clock);
  }

  // --- GIVEN ---

  public async givenRegisteredPlayer(
    overrides: UserMotherOverrides & { plainPassword?: string } = {},
  ): Promise<this> {
    const passwordHash = overrides.plainPassword
      ? await this.passwordHasher.hash(overrides.plainPassword)
      : overrides.passwordHash;
    const player = UserMother.player({ ...overrides, passwordHash });
    await this.userRepository.save(player);
    return this;
  }

  public async givenRegisteredAdmin(
    overrides: UserMotherOverrides & { plainPassword?: string } = {},
  ): Promise<this> {
    const passwordHash = overrides.plainPassword
      ? await this.passwordHasher.hash(overrides.plainPassword)
      : overrides.passwordHash;
    const admin = UserMother.admin({ ...overrides, passwordHash });
    await this.userRepository.save(admin);
    return this;
  }

  // --- WHEN ---

  public async whenRegistering(command: RegisterUserCommand): Promise<this> {
    try {
      this.lastSession = await this.registerUseCase.execute(command);
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public async whenLoggingIn(command: LoginUserCommand): Promise<AuthSessionResult | null> {
    try {
      const session = await this.loginUseCase.execute(command);
      this.lastSession = session;
      return session;
    } catch (error) {
      this.caughtErrors.push(error as Error);
      return null;
    }
  }

  public async whenLoggingOut(userId = '00000000-0000-4000-8000-000000000001'): Promise<this> {
    try {
      this.lastLogout = await this.logoutUseCase.execute({ userId });
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  // --- THEN ---

  public thenSessionShouldMatch(expected: {
    id: string;
    username: string;
    email: string;
    role: UserRoleLiteral;
    expiresInSeconds: number;
  }): void {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastSession).not.toBeNull();
    expect(this.lastSession).toEqual({
      accessToken: expect.stringContaining(expected.id),
      expiresInSeconds: expected.expiresInSeconds,
      expiresAt: new Date(
        new Date('2026-11-29T12:00:00.000Z').getTime() + expected.expiresInSeconds * 1000,
      ).toISOString(),
      user: {
        id: expected.id,
        username: expected.username,
        email: expected.email,
        role: expected.role,
      },
    });
  }

  public async thenStoredPasswordShouldBeHashed(
    emailRaw: string,
    plainPassword: string,
  ): Promise<void> {
    const stored = await this.userRepository.findByEmail(Email.of(emailRaw));
    expect(stored).not.toBeNull();
    expect(stored?.passwordHash).not.toBe(plainPassword);
    await expect(
      this.passwordHasher.verify(plainPassword, stored?.passwordHash ?? ''),
    ).resolves.toBe(true);
  }

  public thenAccountCountShouldBe(expected: number): void {
    expect(this.userRepository.count()).toBe(expected);
  }

  public thenShouldHaveFailedWith<TError extends Error>(
    errorType: new (...args: never[]) => TError,
  ): void {
    expect(this.caughtErrors.length).toBeGreaterThan(0);
    expect(this.caughtErrors[this.caughtErrors.length - 1]).toBeInstanceOf(errorType);
  }

  public thenAllFailuresShouldBeIdentical<TError extends Error>(
    errorType: new (...args: never[]) => TError,
    expectedCount: number,
    expectedMessage: string,
  ): void {
    expect(this.caughtErrors).toHaveLength(expectedCount);
    for (const err of this.caughtErrors) {
      expect(err).toBeInstanceOf(errorType);
      expect(err.message).toBe(expectedMessage);
    }
  }

  public thenLogoutShouldBeConfirmedAt(expectedIso: string): void {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastLogout).toEqual({
      loggedOut: true,
      timestamp: expectedIso,
    });
  }
}
