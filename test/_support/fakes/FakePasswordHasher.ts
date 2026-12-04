import { IPasswordHasher } from '../../../src/modules/identity/ports/out';

export class FakePasswordHasher implements IPasswordHasher {
  public async hash(plainPassword: string): Promise<string> {
    return `hashed:${plainPassword}`;
  }

  public async verify(plainPassword: string, passwordHash: string): Promise<boolean> {
    return passwordHash === `hashed:${plainPassword}`;
  }
}
