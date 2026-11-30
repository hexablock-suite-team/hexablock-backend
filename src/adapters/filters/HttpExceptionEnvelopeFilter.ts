import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Response, Request } from 'express';
import { CLOCK_PORT, IClock, UnexpectedApplicationError } from '../../application';
import {
  DomainError,
  DuplicateAccountError,
  ForbiddenRoleError,
  InvalidCredentialsError,
  InvalidOrExpiredSessionError,
  UnsupportedGameIdError,
  ValidationDomainError,
} from '../../domain';
import { ErrorEnvelopeDto } from '../dtos/common/ErrorEnvelopeDto';

interface MappedHttpError {
  readonly statusCode: number;
  readonly code: string;
  readonly message: string;
  readonly details?: string[];
}

/**
 * Uniform HTTP error envelope translator (`RF-015`, `AGENTS.md` §10).
 * Never exposes stack traces, SQL queries, or ORM internals.
 */
@Catch()
export class HttpExceptionEnvelopeFilter implements ExceptionFilter {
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
    if (exception instanceof ValidationDomainError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        code: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof UnsupportedGameIdError) {
      return {
        statusCode: HttpStatus.BAD_REQUEST,
        code: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof InvalidCredentialsError) {
      return {
        statusCode: HttpStatus.UNAUTHORIZED,
        code: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof InvalidOrExpiredSessionError) {
      return {
        statusCode: HttpStatus.UNAUTHORIZED,
        code: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof ForbiddenRoleError) {
      return {
        statusCode: HttpStatus.FORBIDDEN,
        code: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof DuplicateAccountError) {
      return {
        statusCode: HttpStatus.CONFLICT,
        code: exception.code,
        message: exception.message,
      };
    }

    if (exception instanceof UnexpectedApplicationError || exception instanceof DomainError) {
      return {
        statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
        code: exception.code,
        message: 'Internal server error',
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
    const statusCode = exception.getStatus();
    const rawResponse = exception.getResponse();

    if (statusCode === HttpStatus.TOO_MANY_REQUESTS) {
      return {
        statusCode,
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
          statusCode === HttpStatus.BAD_REQUEST
            ? 'Validation failed'
            : (payload.message[0] ?? message);
      } else if (typeof payload.message === 'string') {
        message = payload.message;
      }
    }

    const codeByStatus: Record<number, string> = {
      [HttpStatus.BAD_REQUEST]: 'VALIDATION_ERROR',
      [HttpStatus.UNAUTHORIZED]: 'UNAUTHORIZED',
      [HttpStatus.FORBIDDEN]: 'FORBIDDEN',
      [HttpStatus.NOT_FOUND]: 'NOT_FOUND',
      [HttpStatus.CONFLICT]: 'DUPLICATE_ACCOUNT',
      [HttpStatus.UNPROCESSABLE_ENTITY]: 'UNPROCESSABLE_ENTITY',
    };

    return {
      statusCode,
      code: codeByStatus[statusCode] ?? 'HTTP_ERROR',
      message,
      details,
    };
  }
}

export { CLOCK_PORT };
