import { IUseCase } from '../../../../shared/ports/in';
import { AuthSessionResult } from './AuthTypes';

export interface LoginUserCommand {
  readonly identifier: string;
  readonly password: string;
}

export type LoginUserInput = LoginUserCommand;

export type ILoginUserUseCase = IUseCase<LoginUserCommand, AuthSessionResult>;

export const LOGIN_USER_USE_CASE = Symbol('ILoginUserUseCase');
