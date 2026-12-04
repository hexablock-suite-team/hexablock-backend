import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  ForbiddenRoleError,
  InvalidOrExpiredSessionError,
  UserRoleLiteral,
} from '../../../core/domain';
import { AuthenticatedHttpRequest } from './CurrentUser.decorator';
import { ROLES_METADATA_KEY } from './Roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  public canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRoleLiteral[]>(ROLES_METADATA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedHttpRequest>();
    if (!request.user) {
      throw new InvalidOrExpiredSessionError();
    }

    if (!requiredRoles.includes(request.user.role)) {
      throw new ForbiddenRoleError();
    }

    return true;
  }
}
