import { IUseCase } from '../../../ports/in';
import { IClock, ILoggerPort } from '../../../ports/out';
import { redactSensitiveFields } from './redactSensitiveFields';

/**
 * Native AOP decorator for structured entry/exit logging (`RNF-08`, `BR-012-2`).
 * Redacts passwords, hashes, and tokens before writing to `ILoggerPort`.
 */
export class LoggingUseCaseDecorator<TCommand, TResult> implements IUseCase<TCommand, TResult> {
  constructor(
    private readonly useCaseName: string,
    private readonly inner: IUseCase<TCommand, TResult>,
    private readonly logger: ILoggerPort,
    private readonly clock: IClock,
  ) {}

  public async execute(command: TCommand): Promise<TResult> {
    const startedAtMs = this.clock.nowMs();
    this.logger.info(`[UseCase] ${this.useCaseName} started`, {
      useCase: this.useCaseName,
      input: redactSensitiveFields(command),
    });

    const output = await this.inner.execute(command);
    const durationMs = Math.max(0, this.clock.nowMs() - startedAtMs);

    this.logger.info(`[UseCase] ${this.useCaseName} succeeded`, {
      useCase: this.useCaseName,
      durationMs,
      output: redactSensitiveFields(output),
    });

    return output;
  }
}
