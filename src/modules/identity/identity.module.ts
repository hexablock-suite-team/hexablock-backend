import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard, RolesGuard } from '../../shared/infrastructure/in';
import {
  CLOCK_PORT,
  IClock,
  ID_GENERATOR_PORT,
  IIdGenerator,
  ITokenService,
  TOKEN_SERVICE_PORT,
} from '../../shared/ports/out';
import { provideUseCaseWithAop } from '../../shared/shared.module';
import { LoginUserUseCase, LogoutUserUseCase, RegisterUserUseCase } from './core/application';
import { AuthController } from './infrastructure/in';
import {
  AdminBootstrapSeeder,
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
    provideUseCaseWithAop({
      provide: REGISTER_USER_USE_CASE,
      name: 'RegisterUserUseCase',
      audit: true,
      inject: [
        USER_REPOSITORY_PORT,
        PASSWORD_HASHER_PORT,
        TOKEN_SERVICE_PORT,
        ID_GENERATOR_PORT,
        CLOCK_PORT,
      ],
      useFactory: (
        userRepository: IUserRepository,
        passwordHasher: IPasswordHasher,
        tokenService: ITokenService,
        idGenerator: IIdGenerator,
        clock: IClock,
      ) =>
        new RegisterUserUseCase(userRepository, passwordHasher, tokenService, idGenerator, clock),
    }),
    provideUseCaseWithAop({
      provide: LOGIN_USER_USE_CASE,
      name: 'LoginUserUseCase',
      audit: true,
      inject: [USER_REPOSITORY_PORT, PASSWORD_HASHER_PORT, TOKEN_SERVICE_PORT, CLOCK_PORT],
      useFactory: (
        userRepository: IUserRepository,
        passwordHasher: IPasswordHasher,
        tokenService: ITokenService,
        clock: IClock,
      ) => new LoginUserUseCase(userRepository, passwordHasher, tokenService, clock),
    }),
    provideUseCaseWithAop({
      provide: LOGOUT_USER_USE_CASE,
      name: 'LogoutUserUseCase',
      audit: false,
      inject: [CLOCK_PORT],
      useFactory: (clock: IClock) => new LogoutUserUseCase(clock),
    }),
    AdminBootstrapSeeder,
    JwtAuthGuard,
    RolesGuard,
  ],
  exports: [
    TOKEN_SERVICE_PORT,
    USER_REPOSITORY_PORT,
    AdminBootstrapSeeder,
    JwtAuthGuard,
    RolesGuard,
  ],
})
export class IdentityModule {}
