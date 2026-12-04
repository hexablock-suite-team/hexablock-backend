import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { decorateUseCase } from '../../shared/core/application';
import { JwtAuthGuard, RolesGuard } from '../../shared/infrastructure/in';
import {
  CLOCK_PORT,
  IClock,
  ID_GENERATOR_PORT,
  IIdGenerator,
  ILoggerPort,
  ITokenService,
  LOGGER_PORT,
  TOKEN_SERVICE_PORT,
} from '../../shared/ports/out';
import { LoginUserUseCase, LogoutUserUseCase, RegisterUserUseCase } from './core/application';
import { AuthController } from './infrastructure/in';
import {
  BcryptPasswordHasher,
  JwtTokenService,
  PostgresUserRepository,
  UserOrmEntity,
} from './infrastructure/out';
import { LOGIN_USER_USE_CASE, LOGOUT_USER_USE_CASE, REGISTER_USER_USE_CASE } from './ports/in';
import {
  IPasswordHasher,
  IUserRepository,
  PASSWORD_HASHER_PORT,
  USER_REPOSITORY_PORT,
} from './ports/out';

@Module({
  imports: [TypeOrmModule.forFeature([UserOrmEntity]), JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    { provide: USER_REPOSITORY_PORT, useClass: PostgresUserRepository },
    { provide: PASSWORD_HASHER_PORT, useClass: BcryptPasswordHasher },
    { provide: TOKEN_SERVICE_PORT, useClass: JwtTokenService },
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
        logger: ILoggerPort,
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
        logger: ILoggerPort,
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
      useFactory: (clock: IClock, logger: ILoggerPort) =>
        decorateUseCase('LogoutUserUseCase', new LogoutUserUseCase(clock), logger, clock),
    },
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [TOKEN_SERVICE_PORT, USER_REPOSITORY_PORT, JwtAuthGuard, RolesGuard],
})
export class IdentityModule {}
