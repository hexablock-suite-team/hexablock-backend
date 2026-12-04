import { IUseCase } from '../../../../shared/ports/in';
import { AuthSessionResult } from './AuthTypes';

export interface RegisterUserCommand {
  readonly username: string;
  readonly email: string;
  readonly password: string;
}

export type RegisterUserInput = RegisterUserCommand;

export type IRegisterUserUseCase = IUseCase<RegisterUserCommand, AuthSessionResult>;

export const REGISTER_USER_USE_CASE = Symbol('IRegisterUserUseCase');
