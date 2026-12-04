export interface AuditEvent {
  readonly action: string;
  readonly outcome: 'SUCCESS' | 'FAILURE';
  readonly timestamp: Date;
  readonly errorCode?: string;
  readonly input?: unknown;
  readonly output?: unknown;
}

export interface IAuditPort {
  record(event: AuditEvent): Promise<void> | void;
}

export const AUDIT_PORT = Symbol('IAuditPort');
