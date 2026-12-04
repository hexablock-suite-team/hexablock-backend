import { InvalidCredentialsError } from '../../src/shared/core/domain';
import { AopDecoratorTestingApi } from '../_support/api/AopDecoratorTestingApi';

describe('Auth AOP UseCase Decorators (RNF-08)', () => {
  it('should_log_duration_and_redact_passwords_and_tokens_when_decorated_use_case_succeeds', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseReturningSession(
      'RegisterUserUseCase',
      35,
    );

    // When
    await api.whenExecutingWithLogging({
      email: 'ana@example.com',
      password: 'PlainPassword123!',
    });

    // Then
    api.thenResultAccessTokenShouldBe('raw-jwt-secret-token');
    api.thenEntryAndExitShouldBeLoggedWithRedaction({
      useCase: 'RegisterUserUseCase',
      email: 'ana@example.com',
      durationMs: 35,
    });
  });

  it('should_rethrow_domain_error_and_log_warning_when_expected_business_rule_fails', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseThrowing(
      'LoginUserUseCase',
      new InvalidCredentialsError(),
    );

    // When
    await api.whenExecutingWithErrorHandling({});

    // Then
    api.thenDomainErrorShouldBeRethrownWithWarning(InvalidCredentialsError, 'INVALID_CREDENTIALS');
  });

  it('should_mask_unexpected_error_as_internal_error_when_wrapped_use_case_crashes', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseThrowing(
      'LoginUserUseCase',
      new Error('SELECT * FROM users WHERE email = $1 failed: connection refused'),
    );

    // When
    await api.whenExecutingWithErrorHandling({});

    // Then
    api.thenUnexpectedErrorShouldBeMaskedWithoutLeakingDetails('SELECT * FROM users');
  });
});
