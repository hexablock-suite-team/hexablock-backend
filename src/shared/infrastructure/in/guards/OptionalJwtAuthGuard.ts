import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { InvalidOrExpiredSessionError } from '../../../core/domain';
import { ITokenService, TOKEN_SERVICE_PORT } from '../../../ports/out';
import { AuthenticatedHttpRequest } from './CurrentUser.decorator';

@Injectable()
export class OptionalJwtAuthGuard implements CanActivate {
  constructor(@Inject(TOKEN_SERVICE_PORT) private readonly tokenService: ITokenService) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    const rawHeader = request.headers?.authorization;
    const authHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!authHeader || authHeader.trim().length === 0) {
      return true;
    }

    if (!authHeader.startsWith('Bearer ')) {
      throw new InvalidOrExpiredSessionError('Malformed Authorization Bearer token.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new InvalidOrExpiredSessionError('Malformed Authorization Bearer token.');
    }

    request.user = await this.tokenService.verifyAccessToken(token);
    return true;
  }
}
