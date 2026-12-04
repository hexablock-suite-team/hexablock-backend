import { ITokenService } from '../../../../shared/ports/out';
import { AuthSessionResult } from '../../ports/in';
import { User } from '../domain';

/**
 * Issues an access token for `user` and shapes the canonical `AuthSessionResult`.
 */
export async function issueAuthSession(
  user: User,
  tokenService: ITokenService,
): Promise<AuthSessionResult> {
  const issued = await tokenService.issueAccessToken({
    sub: user.id.value,
    username: user.username.value,
    email: user.email.value,
    role: user.role.value,
  });

  return {
    accessToken: issued.accessToken,
    expiresInSeconds: issued.expiresInSeconds,
    user: {
      id: user.id.value,
      username: user.username.value,
      email: user.email.value,
      role: user.role.value,
    },
  };
}
