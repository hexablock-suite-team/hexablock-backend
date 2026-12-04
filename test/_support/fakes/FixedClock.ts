import { IClock } from '../../../src/shared/ports/out';

/**
 * Deterministic in-memory clock fake (`ADR-0004`, `docs/TESTING_ARCHITECTURE.md`).
 */
export class FixedClock implements IClock {
  private timestampsMs: number[];
  private cursor = 0;

  constructor(
    timestamps: ReadonlyArray<number | string | Date> = [Date.UTC(2026, 10, 29, 12, 0, 0)],
  ) {
    this.timestampsMs = timestamps.map((item) =>
      typeof item === 'number' ? item : new Date(item).getTime(),
    );
  }

  public setNow(timestamp: number | string | Date): void {
    this.timestampsMs = [typeof timestamp === 'number' ? timestamp : new Date(timestamp).getTime()];
    this.cursor = 0;
  }

  public now(): Date {
    return new Date(this.nowMs());
  }

  public nowMs(): number {
    const index = Math.min(this.cursor, this.timestampsMs.length - 1);
    const value = this.timestampsMs[index];
    if (this.cursor < this.timestampsMs.length - 1) {
      this.cursor += 1;
    }
    return value;
  }
}
