import { IUseCase } from '../../../ports/in';
import { IAuditPort, IClock, ILoggerPort, IMetricsPort } from '../../../ports/out';
import { AuditUseCaseDecorator } from './AuditUseCaseDecorator';
import { ErrorHandlingUseCaseDecorator } from './ErrorHandlingUseCaseDecorator';
import { LoggingUseCaseDecorator } from './LoggingUseCaseDecorator';
import { MetricsUseCaseDecorator } from './MetricsUseCaseDecorator';

export interface DecorateUseCaseOptions<TCommand, TResult> {
  readonly name: string;
  readonly useCase: IUseCase<TCommand, TResult>;
  readonly logger: ILoggerPort;
  readonly clock: IClock;
  readonly metrics: IMetricsPort;
  readonly audit?: IAuditPort;
}

/**
 * Wraps a concrete use case in the shared library-free AOP pipeline (`RNF-08`):
 * `ErrorHandling -> Logging -> Metrics -> [Audit (when provided)] -> ConcreteUseCase`.
 */
export function decorateUseCase<TCommand, TResult>(
  options: DecorateUseCaseOptions<TCommand, TResult>,
): IUseCase<TCommand, TResult> {
  const withAudit = options.audit
    ? new AuditUseCaseDecorator(options.name, options.useCase, options.audit, options.clock)
    : options.useCase;

  const withMetrics = new MetricsUseCaseDecorator(
    options.name,
    withAudit,
    options.metrics,
    options.clock,
  );

  const withLogging = new LoggingUseCaseDecorator(
    options.name,
    withMetrics,
    options.logger,
    options.clock,
  );

  return new ErrorHandlingUseCaseDecorator(options.name, withLogging, options.logger);
}
