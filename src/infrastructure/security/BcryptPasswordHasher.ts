import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { IPasswordHasher } from '../../application';

const DEFAULT_BCRYPT_ROUNDS = 10;

@Injectable()
export class BcryptPasswordHasher implements IPasswordHasher {
  private readonly rounds: number;

  constructor(config: ConfigService) {
    const rawRounds = Number(config.get<string>('BCRYPT_ROUNDS'));
    this.rounds =
      Number.isInteger(rawRounds) && rawRounds >= 4 && rawRounds <= 15
        ? rawRounds
        : DEFAULT_BCRYPT_ROUNDS;
  }

  public async hash(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, this.rounds);
  }

  public async verify(plainPassword: string, passwordHash: string): Promise<boolean> {
    return bcrypt.compare(plainPassword, passwordHash);
  }
}
