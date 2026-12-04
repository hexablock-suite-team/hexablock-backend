import { IUseCase } from '../../../../shared/ports/in';

export interface LogoutUserCommand {
  readonly userId?: string;
}

export type LogoutUserInput = LogoutUserCommand;

export interface LogoutUserResult {
  readonly loggedOut: true;
  readonly timestamp: string;
}

export type ILogoutUserUseCase = IUseCase<LogoutUserCommand, LogoutUserResult>;

export const LOGOUT_USER_USE_CASE = Symbol('ILogoutUserUseCase');
