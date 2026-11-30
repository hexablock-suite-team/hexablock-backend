import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TokenPayload } from '../../application';

export interface AuthenticatedHttpRequest {
  headers?: Record<string, string | string[] | undefined>;
  user?: TokenPayload;
  url?: string;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): TokenPayload | undefined => {
    const request = ctx.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    return request.user;
  },
);
