import { Controller, Get, INestApplication, UseGuards } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/main';
import { IdentityModule } from '../../src/modules/identity/identity.module';
import {
  IPasswordHasher,
  IUserRepository,
  PASSWORD_HASHER_PORT,
  USER_REPOSITORY_PORT,
} from '../../src/modules/identity/ports/out';
import { JwtAuthGuard, Roles, RolesGuard } from '../../src/shared/infrastructure/in';
import { CLOCK_PORT } from '../../src/shared/ports/out';
import { FixedClock } from '../_support/fakes/FixedClock';
import { UserMother } from '../_support/mothers/UserMother';
import { truncatePublicTables } from '../_support/truncate-tables';

@Controller('v1/auth/admin-probe')
class AdminProbeTestController {
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  public checkAdmin(): { ok: true } {
    return { ok: true };
  }
}

describe('Auth HTTP Endpoints (Supertest + PostgreSQL 16)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule, IdentityModule],
      controllers: [AdminProbeTestController],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(new FixedClock(['2026-11-29T12:00:00.000Z']))
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  beforeEach(async () => {
    await truncatePublicTables(app);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('should_return_201_and_24h_jwt_session_without_password_hash_when_register_payload_is_valid', async () => {
    // Given
    const payload = {
      username: 'Ana_Player',
      email: 'Ana@Example.com',
      password: 'StrongPass123!',
    };

    // When
    const response = await request(app.getHttpServer()).post('/api/v1/auth/register').send(payload);

    // Then
    expect(response.status).toBe(201);
    expect(typeof response.body.accessToken).toBe('string');
    expect(response.body.expiresInSeconds).toBe(86400);
    expect(response.body.expiresAt).toBe('2026-11-30T12:00:00.000Z');
    expect(response.body.user).toEqual({
      id: expect.any(String),
      username: 'Ana_Player',
      email: 'ana@example.com',
      role: 'PLAYER',
    });
    expect(response.body.password).toBeUndefined();
    expect(response.body.passwordHash).toBeUndefined();
    expect(response.body.user.passwordHash).toBeUndefined();
  });

  it('should_return_409_error_envelope_when_registering_duplicate_email_or_username', async () => {
    // Given
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'ana_player',
      email: 'ana@example.com',
      password: 'StrongPass123!',
    });

    // When
    const duplicateEmailRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        username: 'another_user',
        email: 'ANA@EXAMPLE.COM',
        password: 'StrongPass123!',
      });
    const duplicateUsernameRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        username: 'ANA_PLAYER',
        email: 'second@example.com',
        password: 'StrongPass123!',
      });

    // Then
    expect(duplicateEmailRes.status).toBe(409);
    expect(duplicateEmailRes.body).toMatchObject({
      statusCode: 409,
      code: 'DUPLICATE_ACCOUNT',
      path: '/api/v1/auth/register',
    });
    expect(duplicateUsernameRes.status).toBe(409);
    expect(duplicateUsernameRes.body.code).toBe('DUPLICATE_ACCOUNT');
  });

  it('should_return_400_error_envelope_when_register_dto_is_invalid_or_has_extra_fields', async () => {
    // Given
    const invalidShortPassword = {
      username: 'ana_player',
      email: 'not-an-email',
      password: '123',
    };
    const nonWhitelistedPayload = {
      username: 'ana_player',
      email: 'ana@example.com',
      password: 'StrongPass123!',
      role: 'ADMIN',
    };

    // When
    const invalidRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(invalidShortPassword);
    const nonWhitelistedRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send(nonWhitelistedPayload);

    // Then
    expect(invalidRes.status).toBe(400);
    expect(invalidRes.body).toMatchObject({
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      path: '/api/v1/auth/register',
    });
    expect(Array.isArray(invalidRes.body.details)).toBe(true);
    expect(nonWhitelistedRes.status).toBe(400);
    expect(nonWhitelistedRes.body.code).toBe('VALIDATION_ERROR');
  });

  it('should_return_200_and_valid_jwt_when_logging_in_with_email_or_username', async () => {
    // Given
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'HexaHero',
      email: 'hero@example.com',
      password: 'StrongPass123!',
    });

    // When
    const loginByEmail = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      identifier: 'HERO@example.com',
      password: 'StrongPass123!',
    });
    const loginByUsername = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      identifier: 'hexahero',
      password: 'StrongPass123!',
    });
    const meResponse = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginByEmail.body.accessToken as string}`);

    // Then
    expect(loginByEmail.status).toBe(200);
    expect(loginByEmail.body.expiresInSeconds).toBe(86400);
    expect(loginByEmail.body.expiresAt).toBe('2026-11-30T12:00:00.000Z');
    expect(loginByUsername.status).toBe(200);
    expect(meResponse.status).toBe(200);
    expect(meResponse.body).toEqual({
      id: loginByEmail.body.user.id,
      username: 'HexaHero',
      email: 'hero@example.com',
      role: 'PLAYER',
    });
  });

  it('should_return_401_generic_error_envelope_when_login_credentials_are_invalid', async () => {
    // Given
    await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'ana_player',
      email: 'ana@example.com',
      password: 'StrongPass123!',
    });

    // When
    const wrongPasswordRes = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      identifier: 'ana@example.com',
      password: 'WrongPassword999!',
    });
    const unknownUserRes = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      identifier: 'ghost@example.com',
      password: 'StrongPass123!',
    });

    // Then
    expect(wrongPasswordRes.status).toBe(401);
    expect(unknownUserRes.status).toBe(401);
    expect(wrongPasswordRes.body).toEqual({
      statusCode: 401,
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid credentials',
      timestamp: '2026-11-29T12:00:00.000Z',
      path: '/api/v1/auth/login',
    });
    expect(unknownUserRes.body).toEqual(wrongPasswordRes.body);
  });

  it('should_return_401_error_envelope_when_jwt_is_missing_tampered_or_expired', async () => {
    // Given
    const jwtService = app.get(JwtService);
    const configService = app.get(ConfigService);
    const secret = configService.getOrThrow<string>('JWT_SECRET');
    const expiredToken = await jwtService.signAsync(
      {
        sub: '00000000-0000-4000-8000-000000000001',
        username: 'ana_player',
        email: 'ana@example.com',
        role: 'PLAYER',
      },
      { secret, expiresIn: -10 },
    );

    // When
    const missingTokenRes = await request(app.getHttpServer()).get('/api/v1/auth/me');
    const tamperedTokenRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.jwt.signature');
    const expiredTokenRes = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expiredToken}`);

    // Then
    expect(missingTokenRes.status).toBe(401);
    expect(missingTokenRes.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
    expect(tamperedTokenRes.status).toBe(401);
    expect(tamperedTokenRes.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
    expect(expiredTokenRes.status).toBe(401);
    expect(expiredTokenRes.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
  });

  it('should_return_403_for_player_and_200_for_admin_when_route_requires_admin_role', async () => {
    // Given
    const userRepo = app.get<IUserRepository>(USER_REPOSITORY_PORT);
    const hasher = app.get<IPasswordHasher>(PASSWORD_HASHER_PORT);
    const adminHash = await hasher.hash('AdminPass123!');
    await userRepo.save(
      UserMother.admin({
        id: '11111111-1111-4111-8111-111111111111',
        username: 'sys_admin',
        email: 'admin@hexablock.test',
        passwordHash: adminHash,
      }),
    );

    const playerRegister = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'normal_player',
      email: 'player@hexablock.test',
      password: 'PlayerPass123!',
    });
    const adminLogin = await request(app.getHttpServer()).post('/api/v1/auth/login').send({
      identifier: 'admin@hexablock.test',
      password: 'AdminPass123!',
    });

    // When
    const playerProbe = await request(app.getHttpServer())
      .get('/api/v1/auth/admin-probe')
      .set('Authorization', `Bearer ${playerRegister.body.accessToken as string}`);
    const adminProbe = await request(app.getHttpServer())
      .get('/api/v1/auth/admin-probe')
      .set('Authorization', `Bearer ${adminLogin.body.accessToken as string}`);

    // Then
    expect(playerProbe.status).toBe(403);
    expect(playerProbe.body.code).toBe('FORBIDDEN_ROLE');
    expect(adminProbe.status).toBe(200);
    expect(adminProbe.body).toEqual({ ok: true });
  });

  it('should_return_200_logged_out_payload_when_authenticated_and_401_when_unauthenticated', async () => {
    // Given
    const registerRes = await request(app.getHttpServer()).post('/api/v1/auth/register').send({
      username: 'logout_player',
      email: 'logout@hexablock.test',
      password: 'PlayerPass123!',
    });

    // When
    const unauthenticatedLogout = await request(app.getHttpServer()).post('/api/v1/auth/logout');
    const authenticatedLogout = await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${registerRes.body.accessToken as string}`);

    // Then
    expect(unauthenticatedLogout.status).toBe(401);
    expect(unauthenticatedLogout.body.code).toBe('SESSION_EXPIRED_OR_INVALID');
    expect(authenticatedLogout.status).toBe(200);
    expect(authenticatedLogout.body).toEqual({
      loggedOut: true,
      timestamp: '2026-11-29T12:00:00.000Z',
    });
  });
});
