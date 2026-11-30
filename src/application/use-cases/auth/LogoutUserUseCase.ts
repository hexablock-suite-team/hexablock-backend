import { IClock } from '../../ports/IClock';
import { IUseCase } from '../../ports/IUseCase';

export interface LogoutUserInput {
  readonly userId?: string;
}

export interface LogoutUserResult {
  readonly loggedOut: true;
  readonly timestamp: string;
}

export const LOGOUT_USER_USE_CASE = Symbol('LogoutUserUseCase');

/**
 * Stateless logout acknowledgment (`UC-014`).
 * The client discards local session credentials and transitions to guest mode (`BR-G5`),
 * while expired/invalid tokens are rejected with 401 by `ITokenService` / `JwtAuthGuard`.
 */
export class LogoutUserUseCase implements IUseCase<LogoutUserInput, LogoutUserResult> {
  constructor(private readonly clock: IClock) {}

  public async execute(): Promise<LogoutUserResult> {
    return {
      loggedOut: true,
      timestamp: this.clock.now().toISOString(),
    };
  }
}
