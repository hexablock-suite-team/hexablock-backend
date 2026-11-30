import { IIdGenerator } from '../../../src/application';

export class SequentialIdGenerator implements IIdGenerator {
  private counter = 0;

  constructor(private readonly prefix = 'user') {}

  public generate(): string {
    this.counter += 1;
    return `${this.prefix}-${this.counter}`;
  }
}
