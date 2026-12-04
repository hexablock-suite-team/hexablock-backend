import { SetMetadata } from '@nestjs/common';
import { UserRoleLiteral } from '../../../core/domain';

export const ROLES_METADATA_KEY = 'hexablock:roles';

export const Roles = (...roles: UserRoleLiteral[]) => SetMetadata(ROLES_METADATA_KEY, roles);
