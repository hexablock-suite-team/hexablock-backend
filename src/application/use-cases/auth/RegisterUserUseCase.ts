import {
  DuplicateAccountError,
  Email,
  User,
  UserId,
  Username,
  UserRole,
  ValidationDomainError,
} from '../../../domain';
import { IClock } from '../../ports/IClock';
import { IIdGenerator } from '../../ports/IIdGenerator';
import { IPasswordHasher } from '../../ports/IPasswordHasher';
import { ITokenService } from '../../ports/ITokenService';
import { IUseCase } from '../../ports/IUseCase';
import { IUserRepository } from '../../ports/IUserRepository';
import { AuthSessionResult } from './AuthTypes';

export interface RegisterUserInput {
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export const REGISTER_USER_USE_CASE = Symbol('RegisterUserUseCase');

export class RegisterUserUseCase implements IUseCase<RegisterUserInput, AuthSessionResult> {
  constructor(
    private readonly userRepository: IUserRepository,
    private readonly passwordHasher: IPasswordHasher,
    private readonly tokenService: ITokenService,
    private readonly idGenerator: IIdGenerator,
    private readonly clock: IClock,
  ) {}

  public async execute(input: RegisterUserInput): Promise<AuthSessionResult> {
    const username = Username.of(input.username);
    const email = Email.of(input.email);

    if (
      typeof input.password !== 'string' ||
      input.password.length < MIN_PASSWORD_LENGTH ||
      input.password.length > MAX_PASSWORD_LENGTH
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

    const passwordHash = await this.passwordHasher.hash(input.password);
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
