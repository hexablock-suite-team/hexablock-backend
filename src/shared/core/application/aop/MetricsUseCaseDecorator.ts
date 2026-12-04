import { IUseCase } from '../../../ports/in';
import { IClock, IMetricsPort } from '../../../ports/out';
import { DomainError } from '../../domain';

/**
 * Native AOP decorator recording execution latency and outcome counts per use case (`RNF-08`).
 */
export class MetricsUseCaseDecorator<TCommand, TResult> implements IUseCase<TCommand, TResult> {
  constructor(
    private readonly useCaseName: string,
    private readonly inner: IUseCase<TCommand, TResult>,
    private readonly metrics: IMetricsPort,
    private readonly clock: IClock,
  ) {}

  public async execute(command: TCommand): Promise<TResult> {
    const startedAtMs = this.clock.nowMs();
    try {
      const output = await this.inner.execute(command);
      const durationMs = Math.max(0, this.clock.nowMs() - startedAtMs);
      this.metrics.recordSuccess(this.useCaseName, durationMs);
      return output;
    } catch (error: unknown) {
      const durationMs = Math.max(0, this.clock.nowMs() - startedAtMs);
      const errorCode = error instanceof DomainError ? error.code : 'INTERNAL_SERVER_ERROR';
      this.metrics.recordFailure(this.useCaseName, errorCode, durationMs);
      throw error;
    }
  }
}
