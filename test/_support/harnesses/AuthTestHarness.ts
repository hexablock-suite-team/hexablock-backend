import { LoginUserUseCase, LogoutUserUseCase, RegisterUserUseCase } from '../../../src/application';
import { User } from '../../../src/domain';
import { FakePasswordHasher } from '../fakes/FakePasswordHasher';
import { FakeTokenService } from '../fakes/FakeTokenService';
import { FixedClock } from '../fakes/FixedClock';
import { InMemoryUserRepository } from '../fakes/InMemoryUserRepository';
import { SequentialIdGenerator } from '../fakes/SequentialIdGenerator';

export class AuthTestHarness {
  public readonly userRepo = new InMemoryUserRepository();
  public readonly passwordHasher = new FakePasswordHasher();
  public readonly tokenService = new FakeTokenService(3600);
  public readonly idGenerator = new SequentialIdGenerator('user');
  public readonly clock = new FixedClock(['2026-11-29T12:00:00.000Z']);

  public readonly registerUser: RegisterUserUseCase;
  public readonly loginUser: LoginUserUseCase;
  public readonly logoutUser: LogoutUserUseCase;

  constructor() {
    this.registerUser = new RegisterUserUseCase(
      this.userRepo,
      this.passwordHasher,
      this.tokenService,
      this.idGenerator,
      this.clock,
    );
    this.loginUser = new LoginUserUseCase(this.userRepo, this.passwordHasher, this.tokenService);
    this.logoutUser = new LogoutUserUseCase(this.clock);
  }

  public async givenExistingUser(user: User): Promise<void> {
    await this.userRepo.save(user);
  }
}
