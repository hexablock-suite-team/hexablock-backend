import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard, UserMapper } from '../../src/adapters';
import { TokenPayload } from '../../src/application';
import { ForbiddenRoleError } from '../../src/domain';
import { UserBuilder } from '../_support/builders/UserBuilder';

function buildRoleExecutionContext(user: TokenPayload | undefined): ExecutionContext {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user }),
    }),
  } as unknown as ExecutionContext;
}

describe('UserMapper and RolesGuard', () => {
  it('should_round_trip_user_between_domain_and_persistence_record_when_mapped', () => {
    // Given
    const original = UserBuilder.anAdmin()
      .withId('admin-99')
      .withUsername('LevelPublisher')
      .withEmail('publisher@example.com')
      .withPasswordHash('hashed:AdminPass123!')
      .build();

    // When
    const persistence = UserMapper.toPersistence(original);
    const restored = UserMapper.toDomain(persistence);
    const publicView = UserMapper.toPublicView(restored);

    // Then
    expect(persistence.usernameLower).toBe('levelpublisher');
    expect(restored.id.equals(original.id)).toBe(true);
    expect(restored.role.value).toBe('ADMIN');
    expect(publicView).toEqual({
      id: 'admin-99',
      username: 'LevelPublisher',
      email: 'publisher@example.com',
      role: 'ADMIN',
    });
  });

  it('should_allow_access_when_authenticated_user_has_required_admin_role', () => {
    // Given
    const reflector = {
      getAllAndOverride: () => ['ADMIN'],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const context = buildRoleExecutionContext({
      sub: 'admin-1',
      username: 'root',
      email: 'root@example.com',
      role: 'ADMIN',
    });

    // When
    const allowed = guard.canActivate(context);

    // Then
    expect(allowed).toBe(true);
  });

  it('should_reject_with_forbidden_error_when_player_accesses_admin_only_route', () => {
    // Given
    const reflector = {
      getAllAndOverride: () => ['ADMIN'],
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    const context = buildRoleExecutionContext({
      sub: 'player-1',
      username: 'ana',
      email: 'ana@example.com',
      role: 'PLAYER',
    });

    // When / Then
    expect(() => guard.canActivate(context)).toThrow(ForbiddenRoleError);
  });
});
