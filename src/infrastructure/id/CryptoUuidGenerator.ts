import { randomUUID } from 'crypto';
import { Injectable } from '@nestjs/common';
import { IIdGenerator } from '../../application';

@Injectable()
export class CryptoUuidGenerator implements IIdGenerator {
  public generate(): string {
    return randomUUID();
  }
}
