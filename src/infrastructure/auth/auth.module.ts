import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthController, JwtAuthGuard, RolesGuard } from '../../adapters';
import {
  CLOCK_PORT,
  ErrorHandlingDecorator,
  IClock,
  ID_GENERATOR_PORT,
  IIdGenerator,
  ILogger,
  IPasswordHasher,
  ITokenService,
  IUseCase,
  IUserRepository,
  LOGGER_PORT,
  LoggingUseCaseDecorator,
  LOGIN_USER_USE_CASE,
  LoginUserUseCase,
  LOGOUT_USER_USE_CASE,
  LogoutUserUseCase,
  PASSWORD_HASHER_PORT,
  REGISTER_USER_USE_CASE,
  RegisterUserUseCase,
  TOKEN_SERVICE_PORT,
  USER_REPOSITORY_PORT,
} from '../../application';
import { UserOrmEntity } from '../database/entities/UserOrmEntity';
import { TypeOrmUserRepository } from '../database/repositories/TypeOrmUserRepository';
import { BcryptPasswordHasher } from '../security/BcryptPasswordHasher';
import { JwtTokenAdapter } from '../security/JwtTokenAdapter';

function decorateUseCase<TInput, TOutput>(
  name: string,
  useCase: IUseCase<TInput, TOutput>,
  logger: ILogger,
  clock: IClock,
): IUseCase<TInput, TOutput> {
  return new ErrorHandlingDecorator(
    name,
    new LoggingUseCaseDecorator(name, useCase, logger, clock),
    logger,
  );
}

@Module({
  imports: [TypeOrmModule.forFeature([UserOrmEntity]), JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    {
      provide: USER_REPOSITORY_PORT,
      useClass: TypeOrmUserRepository,
    },
    {
      provide: PASSWORD_HASHER_PORT,
      useClass: BcryptPasswordHasher,
    },
    {
      provide: TOKEN_SERVICE_PORT,
      useClass: JwtTokenAdapter,
    },
    {
      provide: REGISTER_USER_USE_CASE,
      inject: [
        USER_REPOSITORY_PORT,
        PASSWORD_HASHER_PORT,
        TOKEN_SERVICE_PORT,
        ID_GENERATOR_PORT,
        CLOCK_PORT,
        LOGGER_PORT,
      ],
      useFactory: (
        userRepository: IUserRepository,
        passwordHasher: IPasswordHasher,
        tokenService: ITokenService,
        idGenerator: IIdGenerator,
        clock: IClock,
        logger: ILogger,
      ) =>
        decorateUseCase(
          'RegisterUserUseCase',
          new RegisterUserUseCase(userRepository, passwordHasher, tokenService, idGenerator, clock),
          logger,
          clock,
        ),
    },
    {
      provide: LOGIN_USER_USE_CASE,
      inject: [
        USER_REPOSITORY_PORT,
        PASSWORD_HASHER_PORT,
        TOKEN_SERVICE_PORT,
        CLOCK_PORT,
        LOGGER_PORT,
      ],
      useFactory: (
        userRepository: IUserRepository,
        passwordHasher: IPasswordHasher,
        tokenService: ITokenService,
        clock: IClock,
        logger: ILogger,
      ) =>
        decorateUseCase(
          'LoginUserUseCase',
          new LoginUserUseCase(userRepository, passwordHasher, tokenService),
          logger,
          clock,
        ),
    },
    {
      provide: LOGOUT_USER_USE_CASE,
      inject: [CLOCK_PORT, LOGGER_PORT],
      useFactory: (clock: IClock, logger: ILogger) =>
        decorateUseCase('LogoutUserUseCase', new LogoutUserUseCase(clock), logger, clock),
    },
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [TOKEN_SERVICE_PORT, USER_REPOSITORY_PORT, JwtAuthGuard, RolesGuard],
})
export class AuthModule {}
