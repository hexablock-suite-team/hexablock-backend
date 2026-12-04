import { UserRoleLiteral } from '../../core/domain';

export interface TokenPayload {
  readonly sub: string;
  readonly username: string;
  readonly email: string;
  readonly role: UserRoleLiteral;
}

export interface IssuedToken {
  readonly accessToken: string;
  readonly expiresInSeconds: number;
}

export interface ITokenService {
  issueAccessToken(payload: TokenPayload): Promise<IssuedToken>;
  verifyAccessToken(token: string): Promise<TokenPayload>;
}

export const TOKEN_SERVICE_PORT = Symbol('ITokenService');
