import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { IIdGenerator } from '../../ports/out';

@Injectable()
export class CryptoUuidGenerator implements IIdGenerator {
  public generate(): string {
    return randomUUID();
  }
}
