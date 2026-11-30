import {
  ErrorHandlingDecorator,
  ILogger,
  IUseCase,
  LoggingUseCaseDecorator,
  UnexpectedApplicationError,
} from '../../src/application';
import { InvalidCredentialsError } from '../../src/domain';
import { FixedClock } from '../_support/fakes/FixedClock';

describe('Auth AOP UseCase Decorators (RNF-08)', () => {
  it('should_log_duration_and_redact_passwords_and_tokens_when_decorated_use_case_succeeds', async () => {
    // Given
    const logger: ILogger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    const clock = new FixedClock([1000, 1035]);
    const inner: IUseCase<
      { email: string; password: string },
      { accessToken: string; user: { email: string } }
    > = {
      execute: async (input) => ({
        accessToken: 'raw-jwt-secret-token',
        user: { email: input.email },
      }),
    };
    const decorated = new LoggingUseCaseDecorator('RegisterUserUseCase', inner, logger, clock);

    // When
    const result = await decorated.execute({
      email: 'ana@example.com',
      password: 'PlainPassword123!',
    });

    // Then
    expect(result.accessToken).toBe('raw-jwt-secret-token');
    expect(logger.info).toHaveBeenNthCalledWith(1, '[UseCase] RegisterUserUseCase started', {
      useCase: 'RegisterUserUseCase',
      input: {
        email: 'ana@example.com',
        password: '[REDACTED]',
      },
    });
    expect(logger.info).toHaveBeenNthCalledWith(2, '[UseCase] RegisterUserUseCase succeeded', {
      useCase: 'RegisterUserUseCase',
      durationMs: 35,
      output: {
        accessToken: '[REDACTED]',
        user: { email: 'ana@example.com' },
      },
    });
  });

  it('should_rethrow_domain_error_and_log_warning_when_expected_business_rule_fails', async () => {
    // Given
    const logger: ILogger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    const inner: IUseCase<unknown, never> = {
      execute: async () => {
        throw new InvalidCredentialsError();
      },
    };
    const decorated = new ErrorHandlingDecorator('LoginUserUseCase', inner, logger);

    // When / Then
    await expect(decorated.execute({})).rejects.toThrow(InvalidCredentialsError);
    expect(logger.warn).toHaveBeenCalledWith(
      '[UseCase] LoginUserUseCase rejected with domain error',
      expect.objectContaining({ code: 'INVALID_CREDENTIALS' }),
    );
    expect(logger.error).not.toHaveBeenCalled();
  });

  it('should_mask_unexpected_error_as_internal_error_when_wrapped_use_case_crashes', async () => {
    // Given
    const logger: ILogger = {
      info: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    const inner: IUseCase<unknown, never> = {
      execute: async () => {
        throw new Error('SELECT * FROM users WHERE email = $1 failed: connection refused');
      },
    };
    const decorated = new ErrorHandlingDecorator('LoginUserUseCase', inner, logger);

    // When
    let caught: Error | undefined;
    try {
      await decorated.execute({});
    } catch (err) {
      caught = err as Error;
    }

    // Then
    expect(caught).toBeInstanceOf(UnexpectedApplicationError);
    expect(caught?.message).toBe('Internal server error');
    expect(caught?.message).not.toContain('SELECT * FROM users');
    expect(logger.error).toHaveBeenCalledTimes(1);
  });
});
