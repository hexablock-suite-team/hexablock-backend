import { InvalidCredentialsError } from '../../../domain';
import { IPasswordHasher } from '../../ports/IPasswordHasher';
import { ITokenService } from '../../ports/ITokenService';
import { IUseCase } from '../../ports/IUseCase';
import { IUserRepository } from '../../ports/IUserRepository';
import { AuthSessionResult } from './AuthTypes';

export interface LoginUserInput {
  readonly identifier: string;
  readonly password: string;
}

export const LOGIN_USER_USE_CASE = Symbol('LoginUserUseCase');

export class LoginUserUseCase implements IUseCase<LoginUserInput, AuthSessionResult> {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
  ) {}

  public async execute(input: LoginUserInput): Promise<AuthSessionResult> {
    const rawIdentifier = (input.identifier ?? '').trim();
    if (!rawIdentifier || typeof input.password !== 'string' || input.password.length === 0) {
      throw new InvalidCredentialsError();
    }

    const user = await this.userRepository.findByIdentifier(rawIdentifier);
    if (user === null) {
      throw new InvalidCredentialsError();
    }

    const passwordMatches = await this.passwordHasher.verify(input.password, user.passwordHash);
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
