import { IUseCase } from '../../../ports/in';
import { ILoggerPort } from '../../../ports/out';
import { DomainError } from '../../domain';

export class UnexpectedApplicationError extends DomainError {
  constructor() {
    // RF-015 & AGENTS.md §10: Never leak raw internal/SQL errors to callers.
    super('INTERNAL_SERVER_ERROR', 'Internal server error');
  }
}

/**
 * Native AOP decorator for consistent error handling across use cases (`RNF-08`, `RF-015`).
 * Re-throws expected `DomainError` instances and converts unexpected crashes into a safe
 * `UnexpectedApplicationError` without exposing stack traces or database internals.
 */
export class ErrorHandlingUseCaseDecorator<TCommand, TResult> implements IUseCase<
  TCommand,
  TResult
> {
  constructor(
    private readonly useCaseName: string,
    private readonly inner: IUseCase<TCommand, TResult>,
    private readonly logger: ILoggerPort,
  ) {}

  public async execute(command: TCommand): Promise<TResult> {
    try {
      return await this.inner.execute(command);
    } catch (error: unknown) {
      if (error instanceof DomainError) {
        this.logger.warn(`[UseCase] ${this.useCaseName} rejected with domain error`, {
          useCase: this.useCaseName,
          code: error.code,
          message: error.message,
        });
        throw error;
      }

      this.logger.error(`[UseCase] ${this.useCaseName} failed with unexpected error`, {
        useCase: this.useCaseName,
        errorName: error instanceof Error ? error.name : 'UnknownError',
      });
      throw new UnexpectedApplicationError();
    }
  }
}

export { ErrorHandlingUseCaseDecorator as ErrorHandlingDecorator };
