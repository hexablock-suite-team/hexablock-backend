export interface ILoggerPort {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
}

export type ILogger = ILoggerPort;

export const LOGGER_PORT = Symbol('ILoggerPort');
