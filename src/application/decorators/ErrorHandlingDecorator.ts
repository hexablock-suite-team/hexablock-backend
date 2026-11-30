import { DomainError } from '../../domain';
import { ILogger } from '../ports/ILogger';
import { IUseCase } from '../ports/IUseCase';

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
export class ErrorHandlingDecorator<TInput, TOutput> implements IUseCase<TInput, TOutput> {
  constructor(
    private readonly useCaseName: string,
    private readonly inner: IUseCase<TInput, TOutput>,
    private readonly logger: ILogger,
  ) {}

  public async execute(input: TInput): Promise<TOutput> {
    try {
      return await this.inner.execute(input);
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
