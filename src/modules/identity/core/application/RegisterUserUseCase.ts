import {
  DuplicateAccountError,
  UserId,
  UserRole,
  ValidationDomainError,
} from '../../../../shared/core/domain';
import { IClock, IIdGenerator, ITokenService } from '../../../../shared/ports/out';
import { AuthSessionResult, IRegisterUserUseCase, RegisterUserCommand } from '../../ports/in';
import { IPasswordHasher, IUserRepository } from '../../ports/out';
import { Email, User, Username } from '../domain';

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export class RegisterUserUseCase implements IRegisterUserUseCase {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
    private readonly idGenerator: IIdGenerator,
    private readonly clock: IClock,
  ) {}

  public async execute(command: RegisterUserCommand): Promise<AuthSessionResult> {
    const username = Username.of(command.username);
    const email = Email.of(command.email);

    if (
      typeof command.password !== 'string' ||
      command.password.length < MIN_PASSWORD_LENGTH ||
      command.password.length > MAX_PASSWORD_LENGTH
    ) {
      throw new ValidationDomainError(
        `Password must be between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters long.`,
      );
    }

    const existingByEmail = await this.userRepository.findByEmail(email);
    if (existingByEmail !== null) {
      throw new DuplicateAccountError('Email is already registered.');
    }

    const existingByUsername = await this.userRepository.findByUsername(username);
    if (existingByUsername !== null) {
      throw new DuplicateAccountError('Username is already taken.');
    }

    const passwordHash = await this.passwordHasher.hash(command.password);
    const user = User.create({
      id: UserId.of(this.idGenerator.generate()),
      username,
      email,
      passwordHash,
      role: UserRole.PLAYER,
      createdAt: this.clock.now(),
    });

    await this.userRepository.save(user);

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
