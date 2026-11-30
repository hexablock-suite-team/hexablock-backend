import { IssuedToken, ITokenService, TokenPayload } from '../../../src/application';
import { InvalidOrExpiredSessionError } from '../../../src/domain';

export class FakeTokenService implements ITokenService {
  private readonly tokens = new Map<string, { payload: TokenPayload; expired: boolean }>();
  private counter = 0;

  constructor(private readonly expiresInSeconds = 3600) {}

  public async issueAccessToken(payload: TokenPayload): Promise<IssuedToken> {
    this.counter += 1;
    const accessToken = `fake-jwt-${this.counter}-${payload.sub}`;
    this.tokens.set(accessToken, { payload, expired: false });
    return {
      accessToken,
      expiresInSeconds: this.expiresInSeconds,
    };
  }

  public expireToken(accessToken: string): void {
    const existing = this.tokens.get(accessToken);
    if (existing) {
      this.tokens.set(accessToken, { ...existing, expired: true });
    }
  }

  public async verifyAccessToken(token: string): Promise<TokenPayload> {
    const entry = this.tokens.get(token);
    if (!entry || entry.expired) {
      throw new InvalidOrExpiredSessionError();
    }
    return entry.payload;
  }
}
