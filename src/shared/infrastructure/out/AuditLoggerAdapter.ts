import { Inject, Injectable } from '@nestjs/common';
import { AuditEvent, IAuditPort, ILoggerPort, LOGGER_PORT } from '../../ports/out';

@Injectable()
export class AuditLoggerAdapter implements IAuditPort {
  constructor(
    @Inject(LOGGER_PORT)
    private readonly logger: ILoggerPort,
  ) {}

  public record(event: AuditEvent): void {
    this.logger.info(`[Audit] ${event.action} ${event.outcome}`, {
      action: event.action,
      outcome: event.outcome,
      timestamp: event.timestamp.toISOString(),
      ...(event.errorCode ? { errorCode: event.errorCode } : {}),
      ...(event.input !== undefined ? { input: event.input } : {}),
      ...(event.output !== undefined ? { output: event.output } : {}),
    });
  }
}
