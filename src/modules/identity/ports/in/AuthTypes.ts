import { UserRoleLiteral } from '../../../../shared/core/domain';

export interface AuthenticatedUserView {
  readonly id: string;
  readonly username: string;
  readonly email: string;
  readonly role: UserRoleLiteral;
}

export interface AuthSessionResult {
  readonly accessToken: string;
  readonly expiresInSeconds: number;
  readonly expiresAt: string;
  readonly user: AuthenticatedUserView;
}
