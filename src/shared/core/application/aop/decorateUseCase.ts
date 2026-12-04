import { IUseCase } from '../../../ports/in';
import { IClock, ILoggerPort } from '../../../ports/out';
import { ErrorHandlingUseCaseDecorator } from './ErrorHandlingUseCaseDecorator';
import { LoggingUseCaseDecorator } from './LoggingUseCaseDecorator';

/** Wraps a concrete use case in the shared AOP pipeline (`RNF-08`): error handling -> logging. */
export function decorateUseCase<TCommand, TResult>(
  name: string,
  useCase: IUseCase<TCommand, TResult>,
  logger: ILoggerPort,
  clock: IClock,
): IUseCase<TCommand, TResult> {
  return new ErrorHandlingUseCaseDecorator(
    name,
    new LoggingUseCaseDecorator(name, useCase, logger, clock),
    logger,
  );
}
