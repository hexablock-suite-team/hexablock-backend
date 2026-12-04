import { IClock } from '../../ports/out';

export class SystemClock implements IClock {
  public now(): Date {
    return new Date();
  }

  public nowMs(): number {
    return Date.now();
  }
}
