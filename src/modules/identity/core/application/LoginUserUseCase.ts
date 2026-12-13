import { InvalidCredentialsError } from '../../../../shared/core/domain';
import { IClock, ITokenService } from '../../../../shared/ports/out';
import { AuthSessionResult, ILoginUserUseCase, LoginUserCommand } from '../../ports/in';
import { IPasswordHasher, IUserRepository } from '../../ports/out';
import { issueAuthSession } from './issueAuthSession';

export class LoginUserUseCase implements ILoginUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
    private readonly clock: IClock,
  ) {}

  public async execute(command: LoginUserCommand): Promise<AuthSessionResult> {
    const rawIdentifier = (command.identifier ?? '').trim();
    if (!rawIdentifier || typeof command.password !== 'string' || command.password.length === 0) {
      throw new InvalidCredentialsError();
    }

    const user = await this.userRepository.findByIdentifier(rawIdentifier);
    if (user === null) {
      throw new InvalidCredentialsError();
    }

    const passwordMatches = await this.passwordHasher.verify(command.password, user.passwordHash);
    if (!passwordMatches) {
      throw new InvalidCredentialsError();
    }

    return issueAuthSession(user, this.tokenService, this.clock.now());
  }
}
