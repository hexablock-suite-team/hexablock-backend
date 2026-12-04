import { Injectable, Logger } from '@nestjs/common';
import { ILoggerPort } from '../../ports/out';

@Injectable()
export class NestLoggerAdapter implements ILoggerPort {
  private readonly logger = new Logger('UseCaseAOP');

  public info(message: string, meta?: Record<string, unknown>): void {
    this.logger.log(meta ? `${message} ${JSON.stringify(meta)}` : message);
  }

  public warn(message: string, meta?: Record<string, unknown>): void {
    this.logger.warn(meta ? `${message} ${JSON.stringify(meta)}` : message);
  }

  public error(message: string, meta?: Record<string, unknown>): void {
    this.logger.error(meta ? `${message} ${JSON.stringify(meta)}` : message);
  }
}
