import { IUseCase } from '../../../ports/in';
import { IClock, ILoggerPort } from '../../../ports/out';

const SENSITIVE_KEYS: ReadonlySet<string> = new Set([
  'password',
  'passwordhash',
  'accesstoken',
  'refreshtoken',
  'token',
  'secret',
]);

function redactSensitiveFields(value: unknown): unknown {
  if (value === null || value === undefined) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry) => redactSensitiveFields(entry));
  }
  if (typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else {
        sanitized[key] = redactSensitiveFields(entryValue);
      }
    }
    return sanitized;
  }
  return value;
}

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
