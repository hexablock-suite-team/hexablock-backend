import { IClock } from '../../../../shared/ports/out';
import { ILogoutUserUseCase, LogoutUserResult } from '../../ports/in';

/**
 * Stateless logout acknowledgment (`UC-014`).
 * The client discards local session credentials and transitions to guest mode (`BR-G5`),
 * while expired/invalid tokens are rejected with 401 by `ITokenService` / `JwtAuthGuard`.
 */
export class LogoutUserUseCase implements ILogoutUserUseCase {
  constructor(private readonly clock: IClock) {}

  public async execute(): Promise<LogoutUserResult> {
    return {
      loggedOut: true,
      timestamp: this.clock.now().toISOString(),
    };
  }
}
