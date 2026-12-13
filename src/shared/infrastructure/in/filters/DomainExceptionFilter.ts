import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { DomainError, ErrorCode } from '../../../core/domain';
import { IClock } from '../../../ports/out';
import { ErrorEnvelopeDto } from '../dtos/ErrorEnvelopeDto';

interface MappedHttpError {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly message: string;
  readonly details?: string[];
}

const STATUS_BY_DOMAIN_CODE: Readonly<Record<ErrorCode, number>> = {
  VALIDATION_ERROR: HttpStatus.BAD_REQUEST,
  UNSUPPORTED_GAME_ID: HttpStatus.BAD_REQUEST,
  UNSUPPORTED_VARIANT_OPERATION: HttpStatus.BAD_REQUEST,
  INVALID_LEVEL_AREA: HttpStatus.BAD_REQUEST,
  INVALID_LEVEL_CONFIG: HttpStatus.BAD_REQUEST,
  INVALID_CREDENTIALS: HttpStatus.UNAUTHORIZED,
  SESSION_EXPIRED_OR_INVALID: HttpStatus.UNAUTHORIZED,
  UNAUTHORIZED: HttpStatus.UNAUTHORIZED,
  FORBIDDEN_ROLE: HttpStatus.FORBIDDEN,
  LEVEL_NOT_FOUND: HttpStatus.NOT_FOUND,
  RESOURCE_NOT_FOUND: HttpStatus.NOT_FOUND,
  DUPLICATE_ACCOUNT: HttpStatus.CONFLICT,
  DUPLICATE_LEVEL_NUMBER: HttpStatus.CONFLICT,
  DUPLICATE_LEVEL_ID: HttpStatus.CONFLICT,
  RATE_LIMIT_EXCEEDED: HttpStatus.TOO_MANY_REQUESTS,
  INTERNAL_SERVER_ERROR: HttpStatus.INTERNAL_SERVER_ERROR,
};

/**
 * Uniform HTTP error envelope translator (`RF-015`, `ADR-0007`, `AGENTS.md` §10).
 * Emits strictly the closed 16-code `SCREAMING_SNAKE_CASE` catalog and never leaks
 * stack traces, SQL queries, or PostgreSQL driver internals.
 */
@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  constructor(private readonly clock: IClock) {}

  public catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const mapped = this.mapException(exception);
    const body: ErrorEnvelopeDto = {
      statusCode: mapped.statusCode,
      code: mapped.code,
      message: mapped.message,
      ...(mapped.details && mapped.details.length > 0 ? { details: mapped.details } : {}),
      timestamp: this.clock.now().toISOString(),
      path: request.originalUrl ?? request.url ?? '',
    };

    response.status(mapped.statusCode).json(body);
  }

  private mapException(exception: unknown): MappedHttpError {
    if (exception instanceof DomainError) {
      const statusCode = STATUS_BY_DOMAIN_CODE[exception.code] ?? HttpStatus.INTERNAL_SERVER_ERROR;
      const safeMessage =
        statusCode === HttpStatus.INTERNAL_SERVER_ERROR
          ? 'Internal server error'
          : exception.message;
      return {
        statusCode,
        code: exception.code,
        message: safeMessage,
      };
    }

    if (exception instanceof HttpException) {
      return this.mapNestHttpException(exception);
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
    };
  }

  private mapNestHttpException(exception: HttpException): MappedHttpError {
    const rawStatus = exception.getStatus();
    const rawResponse = exception.getResponse();

    if (rawStatus === HttpStatus.TOO_MANY_REQUESTS) {
      return {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again later.',
      };
    }

    let message = exception.message || 'Request failed';
    let details: string[] | undefined;

    if (typeof rawResponse === 'object' && rawResponse !== null) {
      const payload = rawResponse as { message?: string | string[] };
      if (Array.isArray(payload.message)) {
        details = payload.message;
        message =
          rawStatus === HttpStatus.BAD_REQUEST || rawStatus === HttpStatus.UNPROCESSABLE_ENTITY
            ? 'Validation failed'
            : (payload.message[0] ?? message);
      } else if (typeof payload.message === 'string') {
        message = payload.message;
      }
    }

    if (rawStatus === HttpStatus.BAD_REQUEST || rawStatus === HttpStatus.UNPROCESSABLE_ENTITY) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        code: 'VALIDATION_ERROR',
        message,
        details,
      };
    }

    if (rawStatus === HttpStatus.UNAUTHORIZED) {
      return {
        statusCode: HttpStatus.UNAUTHORIZED,
        code: 'UNAUTHORIZED',
        message,
      };
    }

    if (rawStatus === HttpStatus.FORBIDDEN) {
      return {
        statusCode: HttpStatus.FORBIDDEN,
        code: 'FORBIDDEN_ROLE',
        message,
      };
    }

    if (rawStatus === HttpStatus.NOT_FOUND) {
      return {
        statusCode: HttpStatus.NOT_FOUND,
        code: 'RESOURCE_NOT_FOUND',
        message,
      };
    }

    if (rawStatus === HttpStatus.CONFLICT) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: 'DUPLICATE_ACCOUNT',
        message,
      };
    }

    return {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error',
    };
  }
}

export { DomainExceptionFilter as HttpExceptionEnvelopeFilter };
