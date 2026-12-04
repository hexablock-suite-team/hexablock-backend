export interface IPasswordHasher {
  hash(plainPassword: string): Promise<string>;
  verify(plainPassword: string, passwordHash: string): Promise<boolean>;
}

export const PASSWORD_HASHER_PORT = Symbol('IPasswordHasher');
