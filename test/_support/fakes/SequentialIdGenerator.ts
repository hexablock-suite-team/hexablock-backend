import { IIdGenerator } from '../../../src/shared/ports/out';

export class SequentialIdGenerator implements IIdGenerator {
  private counter = 0;

  public generate(): string {
    this.counter += 1;
    const suffix = String(this.counter).padStart(12, '0');
    return `00000000-0000-4000-8000-${suffix}`;
  }
}
