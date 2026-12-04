import {
  AuditUseCaseDecorator,
  decorateUseCase,
  ErrorHandlingUseCaseDecorator,
  LoggingUseCaseDecorator,
  MetricsUseCaseDecorator,
  UnexpectedApplicationError,
} from '../../../src/shared/core/application';
import { IUseCase } from '../../../src/shared/ports/in';
import { IAuditPort, ILoggerPort, IMetricsPort } from '../../../src/shared/ports/out';
import { FixedClock } from '../fakes/FixedClock';

/**
 * Level-2 Testing API encapsulating observable `ILoggerPort`, `IMetricsPort`, and `IAuditPort` spies
 * for AOP decorator specs (`RNF-08`, `ADR-0007`).
 */
export class AopDecoratorTestingApi {
  private readonly logger: ILoggerPort = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  private readonly metrics: IMetricsPort = {
    recordSuccess: jest.fn(),
    recordFailure: jest.fn(),
  };

  private readonly audit: IAuditPort = {
    record: jest.fn(),
  };

  private clock = new FixedClock([1000, 1035]);
  private expectedDurationMs = 35;
  private innerUseCase: IUseCase<unknown, unknown> = {
    execute: async (input) => input,
  };
  private useCaseName = 'TestUseCase';
  private lastResult: unknown;
  private caughtError: Error | null = null;

  public givenUseCaseReturningSession(useCaseName: string, durationMs: number): this {
    this.useCaseName = useCaseName;
    this.expectedDurationMs = durationMs;
    this.clock = new FixedClock([1000, 1000 + durationMs]);
    this.innerUseCase = {
      execute: async (input) => {
        const payload = input as { email: string; password: string };
        return {
          accessToken: 'raw-jwt-secret-token',
          user: { email: payload.email },
        };
      },
    };
    return this;
  }

  public givenUseCaseThrowing(useCaseName: string, error: Error): this {
    this.useCaseName = useCaseName;
    this.innerUseCase = {
      execute: async () => {
        throw error;
      },
    };
    return this;
  }

  public async whenExecutingWithLogging<TInput>(input: TInput): Promise<this> {
    const decorated = new LoggingUseCaseDecorator(
      this.useCaseName,
      this.innerUseCase,
      this.logger,
      this.clock,
    );
    try {
      this.lastResult = await decorated.execute(input);
    } catch (error) {
      this.caughtError = error as Error;
    }
    return this;
  }

  public async whenExecutingWithErrorHandling<TInput>(input: TInput): Promise<this> {
    const decorated = new ErrorHandlingUseCaseDecorator(
      this.useCaseName,
      this.innerUseCase,
      this.logger,
    );
    try {
      this.lastResult = await decorated.execute(input);
    } catch (error) {
      this.caughtError = error as Error;
    }
    return this;
  }

  public async whenExecutingWithMetrics<TInput>(input: TInput): Promise<this> {
    const decorated = new MetricsUseCaseDecorator(
      this.useCaseName,
      this.innerUseCase,
      this.metrics,
      this.clock,
    );
    try {
      this.lastResult = await decorated.execute(input);
    } catch (error) {
      this.caughtError = error as Error;
    }
    return this;
  }

  public async whenExecutingWithAudit<TInput>(input: TInput): Promise<this> {
    const decorated = new AuditUseCaseDecorator(
      this.useCaseName,
      this.innerUseCase,
      this.audit,
      this.clock,
    );
    try {
      this.lastResult = await decorated.execute(input);
    } catch (error) {
      this.caughtError = error as Error;
    }
    return this;
  }

  public async whenExecutingFullPipeline<TInput>(
    input: TInput,
    options: { audit: boolean },
  ): Promise<this> {
    const pipelineClock = new FixedClock([
      1000,
      1000,
      1000 + this.expectedDurationMs,
      1000 + this.expectedDurationMs,
      1000 + this.expectedDurationMs,
    ]);
    const decorated = decorateUseCase({
      name: this.useCaseName,
      useCase: this.innerUseCase,
      logger: this.logger,
      clock: pipelineClock,
      metrics: this.metrics,
      audit: options.audit ? this.audit : undefined,
    });
    try {
      this.lastResult = await decorated.execute(input);
    } catch (error) {
      this.caughtError = error as Error;
    }
    return this;
  }

  public thenResultAccessTokenShouldBe(expectedToken: string): void {
    expect(this.caughtError).toBeNull();
    expect((this.lastResult as { accessToken: string }).accessToken).toBe(expectedToken);
  }

  public thenEntryAndExitShouldBeLoggedWithRedaction(expected: {
    useCase: string;
    email: string;
    durationMs: number;
  }): void {
    expect(this.logger.info).toHaveBeenNthCalledWith(1, `[UseCase] ${expected.useCase} started`, {
      useCase: expected.useCase,
      input: {
        email: expected.email,
        password: '[REDACTED]',
      },
    });
    expect(this.logger.info).toHaveBeenNthCalledWith(2, `[UseCase] ${expected.useCase} succeeded`, {
      useCase: expected.useCase,
      durationMs: expected.durationMs,
      output: {
        accessToken: '[REDACTED]',
        user: { email: expected.email },
      },
    });
  }

  public thenDomainErrorShouldBeRethrownWithWarning<TError extends Error>(
    errorType: new (...args: never[]) => TError,
    expectedCode: string,
  ): void {
    expect(this.caughtError).toBeInstanceOf(errorType);
    expect(this.logger.warn).toHaveBeenCalledWith(
      `[UseCase] ${this.useCaseName} rejected with domain error`,
      expect.objectContaining({ code: expectedCode }),
    );
    expect(this.logger.error).not.toHaveBeenCalled();
  }

  public thenUnexpectedErrorShouldBeMaskedWithoutLeakingDetails(leakedSubstring: string): void {
    expect(this.caughtError).toBeInstanceOf(UnexpectedApplicationError);
    expect(this.caughtError?.message).toBe('Internal server error');
    expect(this.caughtError?.message).not.toContain(leakedSubstring);
    expect(this.logger.error).toHaveBeenCalledTimes(1);
  }

  public thenSuccessMetricShouldBeRecorded(useCaseName: string, durationMs: number): void {
    expect(this.metrics.recordSuccess).toHaveBeenCalledWith(useCaseName, durationMs);
    expect(this.metrics.recordFailure).not.toHaveBeenCalled();
  }

  public thenFailureMetricShouldBeRecorded(useCaseName: string, expectedCode: string): void {
    expect(this.metrics.recordFailure).toHaveBeenCalledWith(
      useCaseName,
      expectedCode,
      expect.any(Number),
    );
    expect(this.metrics.recordSuccess).not.toHaveBeenCalled();
  }

  public thenSuccessAuditShouldBeRecordedWithRedaction(expected: {
    action: string;
    email: string;
  }): void {
    expect(this.audit.record).toHaveBeenCalledWith({
      action: expected.action,
      outcome: 'SUCCESS',
      timestamp: expect.any(Date),
      input: {
        email: expected.email,
        password: '[REDACTED]',
      },
      output: {
        accessToken: '[REDACTED]',
        user: { email: expected.email },
      },
    });
  }

  public thenFailureAuditShouldBeRecordedWithRedaction(expected: {
    action: string;
    errorCode: string;
    email: string;
  }): void {
    expect(this.audit.record).toHaveBeenCalledWith({
      action: expected.action,
      outcome: 'FAILURE',
      errorCode: expected.errorCode,
      timestamp: expect.any(Date),
      input: {
        email: expected.email,
        password: '[REDACTED]',
      },
    });
  }

  public thenAuditShouldNotBeRecorded(): void {
    expect(this.audit.record).not.toHaveBeenCalled();
  }
}
