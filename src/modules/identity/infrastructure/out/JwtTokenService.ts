import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InvalidOrExpiredSessionError, UserRole } from '../../../../shared/core/domain';
import { IssuedToken, ITokenService, TokenPayload } from '../../../../shared/ports/out';

const DEFAULT_EXPIRES_IN_SECONDS = 86400;

export function parseDurationToSeconds(raw: string | undefined): number {
  if (!raw || raw.trim().length === 0) {
    return DEFAULT_EXPIRES_IN_SECONDS;
  }
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const match = /^(\d+)\s*([smhd])$/i.exec(trimmed);
  if (!match) {
    return DEFAULT_EXPIRES_IN_SECONDS;
  }
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  return Number(match[1]) * (multipliers[match[2].toLowerCase()] ?? 3600);
}

@Injectable()
export class JwtTokenService implements ITokenService {
  private readonly secret: string;
  private readonly expiresInSeconds: number;

  constructor(
    private readonly jwtService: JwtService,
    config: ConfigService,
  ) {
    const configuredSecret = config.get<string>('JWT_SECRET');
    if (!configuredSecret || configuredSecret.trim().length === 0) {
      throw new Error('JWT_SECRET environment variable must be configured.');
    }
    this.secret = configuredSecret;
    this.expiresInSeconds = parseDurationToSeconds(config.get<string>('JWT_EXPIRES_IN'));
  }

  public async issueAccessToken(payload: TokenPayload): Promise<IssuedToken> {
    const accessToken = await this.jwtService.signAsync(
      {
        sub: payload.sub,
        username: payload.username,
        email: payload.email,
        role: payload.role,
      },
      { secret: this.secret, expiresIn: this.expiresInSeconds },
    );
    return { accessToken, expiresInSeconds: this.expiresInSeconds };
  }

  public async verifyAccessToken(token: string): Promise<TokenPayload> {
    try {
      const verified = await this.jwtService.verifyAsync<Record<string, unknown>>(token, {
        secret: this.secret,
      });

      if (
        typeof verified.sub !== 'string' ||
        typeof verified.username !== 'string' ||
        typeof verified.email !== 'string' ||
        typeof verified.role !== 'string'
      ) {
        throw new InvalidOrExpiredSessionError('Token payload is malformed.');
      }

      return {
        sub: verified.sub,
        username: verified.username,
        email: verified.email,
        role: UserRole.of(verified.role).value,
      };
    } catch (error: unknown) {
      if (error instanceof InvalidOrExpiredSessionError) {
        throw error;
      }
      throw new InvalidOrExpiredSessionError('Session is invalid or has expired.');
    }
  }
}
