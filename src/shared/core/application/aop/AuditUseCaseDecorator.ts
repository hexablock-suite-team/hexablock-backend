import { IUseCase } from '../../../ports/in';
import { IAuditPort, IClock } from '../../../ports/out';
import { DomainError } from '../../domain';
import { redactSensitiveFields } from './redactSensitiveFields';

/**
 * Native AOP decorator emitting redacted audit trail events for security/admin mutations (`RNF-08`).
 */
export class AuditUseCaseDecorator<TCommand, TResult> implements IUseCase<TCommand, TResult> {
  constructor(
    private readonly actionName: string,
    private readonly inner: IUseCase<TCommand, TResult>,
    private readonly audit: IAuditPort,
    private readonly clock: IClock,
  ) {}

  public async execute(command: TCommand): Promise<TResult> {
    const redactedInput = redactSensitiveFields(command);
    try {
      const output = await this.inner.execute(command);
      await this.audit.record({
        action: this.actionName,
        outcome: 'SUCCESS',
        timestamp: this.clock.now(),
        input: redactedInput,
        output: redactSensitiveFields(output),
      });
      return output;
    } catch (error: unknown) {
      const errorCode = error instanceof DomainError ? error.code : 'INTERNAL_SERVER_ERROR';
      await this.audit.record({
        action: this.actionName,
        outcome: 'FAILURE',
        errorCode,
        timestamp: this.clock.now(),
        input: redactedInput,
      });
      throw error;
    }
  }
}
