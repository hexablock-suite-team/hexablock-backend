import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { ITokenService, TOKEN_SERVICE_PORT } from '../../application';
import { InvalidOrExpiredSessionError } from '../../domain';
import { AuthenticatedHttpRequest } from './CurrentUser.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(TOKEN_SERVICE_PORT) private readonly tokenService: ITokenService) {}

  public async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    const rawHeader = request.headers?.authorization;
    const authHeader = Array.isArray(rawHeader) ? rawHeader[0] : rawHeader;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new InvalidOrExpiredSessionError('Missing or malformed Authorization Bearer token.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new InvalidOrExpiredSessionError('Missing or malformed Authorization Bearer token.');
    }

    request.user = await this.tokenService.verifyAccessToken(token);
    return true;
  }
}
