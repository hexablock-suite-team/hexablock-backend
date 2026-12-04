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

  it('should_record_success_metric_with_duration_when_use_case_succeeds', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseReturningSession('LoginUserUseCase', 42);

    // When
    await api.whenExecutingWithMetrics({
      email: 'ana@example.com',
      password: 'PlainPassword123!',
    });

    // Then
    api.thenSuccessMetricShouldBeRecorded('LoginUserUseCase', 42);
  });

  it('should_record_failure_metric_with_error_code_when_use_case_throws', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseThrowing(
      'LoginUserUseCase',
      new InvalidCredentialsError(),
    );

    // When
    await api.whenExecutingWithMetrics({});

    // Then
    api.thenFailureMetricShouldBeRecorded('LoginUserUseCase', 'INVALID_CREDENTIALS');
  });

  it('should_record_success_audit_event_with_redacted_secrets_when_audited_use_case_succeeds', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseReturningSession(
      'RegisterUserUseCase',
      25,
    );

    // When
    await api.whenExecutingWithAudit({
      email: 'ana@example.com',
      password: 'PlainPassword123!',
    });

    // Then
    api.thenSuccessAuditShouldBeRecordedWithRedaction({
      action: 'RegisterUserUseCase',
      email: 'ana@example.com',
    });
  });

  it('should_record_failure_audit_event_with_redacted_secrets_when_audited_use_case_fails', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseThrowing(
      'LoginUserUseCase',
      new InvalidCredentialsError(),
    );

    // When
    await api.whenExecutingWithAudit({
      email: 'ana@example.com',
      password: 'WrongPassword123!',
    });

    // Then
    api.thenFailureAuditShouldBeRecordedWithRedaction({
      action: 'LoginUserUseCase',
      errorCode: 'INVALID_CREDENTIALS',
      email: 'ana@example.com',
    });
  });

  it('should_execute_full_aop_pipeline_without_audit_when_audit_is_disabled', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseReturningSession('LogoutUserUseCase', 15);

    // When
    await api.whenExecutingFullPipeline(
      { email: 'ana@example.com', password: 'PlainPassword123!' },
      { audit: false },
    );

    // Then
    api.thenResultAccessTokenShouldBe('raw-jwt-secret-token');
    api.thenSuccessMetricShouldBeRecorded('LogoutUserUseCase', 15);
    api.thenAuditShouldNotBeRecorded();
  });

  it('should_execute_full_aop_pipeline_with_audit_when_audit_is_enabled', async () => {
    // Given
    const api = new AopDecoratorTestingApi().givenUseCaseReturningSession(
      'RegisterUserUseCase',
      20,
    );

    // When
    await api.whenExecutingFullPipeline(
      { email: 'ana@example.com', password: 'PlainPassword123!' },
      { audit: true },
    );

    // Then
    api.thenResultAccessTokenShouldBe('raw-jwt-secret-token');
    api.thenSuccessMetricShouldBeRecorded('RegisterUserUseCase', 20);
    api.thenSuccessAuditShouldBeRecordedWithRedaction({
      action: 'RegisterUserUseCase',
      email: 'ana@example.com',
    });
  });
});
