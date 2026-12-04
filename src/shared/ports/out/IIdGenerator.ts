export interface IIdGenerator {
  generate(): string;
}

export const ID_GENERATOR_PORT = Symbol('IIdGenerator');
