import { InvalidCredentialsError } from '../../../../shared/core/domain';
import { ITokenService } from '../../../../shared/ports/out';
import { AuthSessionResult, ILoginUserUseCase, LoginUserCommand } from '../../ports/in';
import { IPasswordHasher, IUserRepository } from '../../ports/out';

export class LoginUserUseCase implements ILoginUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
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

    const issued = await this.tokenService.issueAccessToken({
      sub: user.id.value,
      username: user.username.value,
      email: user.email.value,
      role: user.role.value,
    });

    return {
      accessToken: issued.accessToken,
      expiresInSeconds: issued.expiresInSeconds,
      user: {
        id: user.id.value,
        username: user.username.value,
        email: user.email.value,
        role: user.role.value,
      },
    };
  }
}
