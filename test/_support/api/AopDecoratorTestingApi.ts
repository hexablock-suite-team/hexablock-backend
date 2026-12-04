import {
  ErrorHandlingUseCaseDecorator,
  LoggingUseCaseDecorator,
  UnexpectedApplicationError,
} from '../../../src/shared/core/application';
import { IUseCase } from '../../../src/shared/ports/in';
import { ILoggerPort } from '../../../src/shared/ports/out';
import { FixedClock } from '../fakes/FixedClock';

/**
 * Level-2 Testing API encapsulating observable `ILoggerPort` spies for AOP decorator specs (`RNF-08`, `ADR-0007`).
 */
export class AopDecoratorTestingApi {
  private readonly logger: ILoggerPort = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  private clock = new FixedClock([1000, 1035]);
  private innerUseCase: IUseCase<unknown, unknown> = {
    execute: async (input) => input,
  };
  private useCaseName = 'TestUseCase';
  private lastResult: unknown;
  private caughtError: Error | null = null;

  public givenUseCaseReturningSession(useCaseName: string, durationMs: number): this {
    this.useCaseName = useCaseName;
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
}
