import { ArgumentsHost, ExecutionContext, HttpException, HttpStatus } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import { AppModule } from '../../src/app.module';
import { Email, Username } from '../../src/modules/identity/core/domain';
import { UserMapper } from '../../src/modules/identity/infrastructure/out';
import { IUserRepository, USER_REPOSITORY_PORT } from '../../src/modules/identity/ports/out';
import {
  DuplicateAccountError,
  DuplicateLevelNumberError,
  ERROR_CODES,
  ForbiddenRoleError,
  InvalidCredentialsError,
  InvalidLevelAreaError,
  InvalidLevelConfigError,
  InvalidOrExpiredSessionError,
  LevelNotFoundError,
  ResourceNotFoundError,
  UnauthorizedDomainError,
  UnsupportedGameIdError,
  UnsupportedVariantOperationError,
  ValidationDomainError,
} from '../../src/shared/core/domain';
import { DomainExceptionFilter, RolesGuard } from '../../src/shared/infrastructure/in';
import { CLOCK_PORT, TokenPayload } from '../../src/shared/ports/out';
import { FixedClock } from '../_support/fakes/FixedClock';
import { UserMother } from '../_support/mothers/UserMother';
import { truncatePublicTables } from '../_support/truncate-tables';

function buildRoleExecutionContext(user: TokenPayload | undefined): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

function captureExceptionEnvelope(
  filter: DomainExceptionFilter,
  exception: unknown,
  path = '/api/v1/test',
): { status: number; body: Record<string, unknown> } {
  let capturedStatus = 0;
  let capturedBody: Record<string, unknown> = {};

  const host = {
    switchToHttp: () => ({
      getResponse: () => ({
        status: (code: number) => {
          capturedStatus = code;
          return {
            json: (payload: Record<string, unknown>) => {
              capturedBody = payload;
            },
          };
        },
      }),
      getRequest: () => ({
        originalUrl: path,
        url: path,
      }),
    }),
  } as unknown as ArgumentsHost;

  filter.catch(exception, host);
  return { status: capturedStatus, body: capturedBody };
}

describe('Identity Persistence, Mappers, Guards & DomainExceptionFilter (PostgreSQL 16)', () => {
  let app: INestApplication;
  let userRepository: IUserRepository;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(CLOCK_PORT)
      .useValue(new FixedClock(['2026-11-29T12:00:00.000Z']))
      .compile();

    app = moduleRef.createNestApplication();
    await app.init();
    userRepository = app.get<IUserRepository>(USER_REPOSITORY_PORT);
  });

  beforeEach(async () => {
    await truncatePublicTables(app);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }
  });

  it('should_round_trip_user_between_domain_and_orm_entity_when_mapped', () => {
    // Given
    const original = UserMother.admin({
      id: '11111111-1111-4111-8111-111111111199',
      username: 'LevelPublisher',
      email: 'publisher@example.com',
      passwordHash: 'hashed:AdminPass123!',
    });

    // When
    const ormEntity = UserMapper.toPersistence(original);
    const restored = UserMapper.toDomain(ormEntity);

    // Then
    expect(ormEntity.id).toBe('11111111-1111-4111-8111-111111111199');
    expect(ormEntity.createdAt).toBeInstanceOf(Date);
    expect(restored.id.equals(original.id)).toBe(true);
    expect(restored.username.value).toBe('LevelPublisher');
    expect(restored.email.value).toBe('publisher@example.com');
    expect(restored.role.value).toBe('ADMIN');
    expect(restored.createdAt.toISOString()).toBe(original.createdAt.toISOString());
  });

  it('should_enforce_case_insensitive_uniqueness_and_lookups_in_postgresql_when_users_are_saved', async () => {
    // Given
    const player = UserMother.player({
      id: '22222222-2222-4222-8222-222222222201',
      username: 'Ana_Player',
      email: 'ana@example.com',
    });
    await userRepository.save(player);

    const conflictingUsername = UserMother.player({
      id: '22222222-2222-4222-8222-222222222202',
      username: 'ANA_PLAYER',
      email: 'other@example.com',
    });

    // When
    const byUpperUsername = await userRepository.findByUsername(Username.of('ANA_PLAYER'));
    const byUpperEmail = await userRepository.findByEmail(Email.of('ANA@EXAMPLE.COM'));
    const byIdentifier = await userRepository.findByIdentifier('ANA_PLAYER');

    // Then
    expect(byUpperUsername?.id.value).toBe(player.id.value);
    expect(byUpperEmail?.id.value).toBe(player.id.value);
    expect(byIdentifier?.id.value).toBe(player.id.value);
    await expect(userRepository.save(conflictingUsername)).rejects.toThrow(DuplicateAccountError);
  });

  it('should_allow_access_when_authenticated_user_has_required_admin_role', () => {
    // Given
    const reflector = {
      getAllAndOverride: () => ['ADMIN'],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const context = buildRoleExecutionContext({
      sub: '11111111-1111-4111-8111-111111111199',
      username: 'root',
      email: 'root@example.com',
      role: 'ADMIN',
    });

    // When
    const allowed = guard.canActivate(context);

    // Then
    expect(allowed).toBe(true);
  });

  it('should_reject_with_forbidden_error_when_player_accesses_admin_only_route', () => {
    // Given
    const reflector = {
      getAllAndOverride: () => ['ADMIN'],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const context = buildRoleExecutionContext({
      sub: '00000000-0000-4000-8000-000000000001',
      username: 'ana',
      email: 'ana@example.com',
      role: 'PLAYER',
    });

    // When
    const attemptActivate = () => guard.canActivate(context);

    // Then
    expect(attemptActivate).toThrow(ForbiddenRoleError);
  });

  it('should_translate_every_domain_and_http_exception_into_closed_error_catalog_when_filtered', () => {
    // Given
    const filter = new DomainExceptionFilter(new FixedClock(['2026-11-29T12:00:00.000Z']));
    const cases: Array<{ err: unknown; expectedStatus: number; expectedCode: string }> = [
      {
        err: new ValidationDomainError('bad input'),
        expectedStatus: 400,
        expectedCode: 'VALIDATION_ERROR',
      },
      {
        err: new UnsupportedGameIdError('hexa_sort'),
        expectedStatus: 400,
        expectedCode: 'UNSUPPORTED_GAME_ID',
      },
      {
        err: new UnsupportedVariantOperationError('not allowed'),
        expectedStatus: 400,
        expectedCode: 'UNSUPPORTED_VARIANT_OPERATION',
      },
      {
        err: new InvalidLevelAreaError(4, 5),
        expectedStatus: 400,
        expectedCode: 'INVALID_LEVEL_AREA',
      },
      {
        err: new InvalidLevelConfigError('dup coord'),
        expectedStatus: 400,
        expectedCode: 'INVALID_LEVEL_CONFIG',
      },
      {
        err: new InvalidCredentialsError(),
        expectedStatus: 401,
        expectedCode: 'INVALID_CREDENTIALS',
      },
      {
        err: new InvalidOrExpiredSessionError(),
        expectedStatus: 401,
        expectedCode: 'SESSION_EXPIRED_OR_INVALID',
      },
      { err: new UnauthorizedDomainError(), expectedStatus: 401, expectedCode: 'UNAUTHORIZED' },
      { err: new ForbiddenRoleError(), expectedStatus: 403, expectedCode: 'FORBIDDEN_ROLE' },
      {
        err: new LevelNotFoundError('hexa_fit', 5),
        expectedStatus: 404,
        expectedCode: 'LEVEL_NOT_FOUND',
      },
      { err: new ResourceNotFoundError(), expectedStatus: 404, expectedCode: 'RESOURCE_NOT_FOUND' },
      { err: new DuplicateAccountError(), expectedStatus: 409, expectedCode: 'DUPLICATE_ACCOUNT' },
      {
        err: new DuplicateLevelNumberError('hexa_fit', 1),
        expectedStatus: 409,
        expectedCode: 'DUPLICATE_LEVEL_NUMBER',
      },
      {
        err: new HttpException('Too Many Requests', HttpStatus.TOO_MANY_REQUESTS),
        expectedStatus: 429,
        expectedCode: 'RATE_LIMIT_EXCEEDED',
      },
      {
        err: new Error('raw pg syntax error near SELECT'),
        expectedStatus: 500,
        expectedCode: 'INTERNAL_SERVER_ERROR',
      },
    ];

    // When
    const results = cases.map((testCase) => ({
      testCase,
      ...captureExceptionEnvelope(filter, testCase.err),
    }));

    // Then
    for (const { testCase, status, body } of results) {
      expect(status).toBe(testCase.expectedStatus);
      expect(body.code).toBe(testCase.expectedCode);
      expect(ERROR_CODES).toContain(body.code);
      expect(String(body.message)).not.toContain('SELECT');
    }
  });
});
