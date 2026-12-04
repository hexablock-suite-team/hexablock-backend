import { Injectable } from '@nestjs/common';
import { IMetricsPort } from '../../ports/out';

export interface UseCaseMetricCounter {
  successCount: number;
  failureCount: number;
  totalDurationMs: number;
  lastErrorCode?: string;
}

@Injectable()
export class InMemoryMetricsAdapter implements IMetricsPort {
  private readonly counters = new Map<string, UseCaseMetricCounter>();

  public recordSuccess(useCaseName: string, durationMs: number): void {
    const current = this.getOrCreate(useCaseName);
    current.successCount += 1;
    current.totalDurationMs += durationMs;
  }

  public recordFailure(useCaseName: string, errorCode: string, durationMs: number): void {
    const current = this.getOrCreate(useCaseName);
    current.failureCount += 1;
    current.totalDurationMs += durationMs;
    current.lastErrorCode = errorCode;
  }

  public snapshot(): Readonly<Record<string, UseCaseMetricCounter>> {
    const result: Record<string, UseCaseMetricCounter> = {};
    for (const [key, value] of this.counters.entries()) {
      result[key] = { ...value };
    }
    return result;
  }

  private getOrCreate(useCaseName: string): UseCaseMetricCounter {
    let counter = this.counters.get(useCaseName);
    if (!counter) {
      counter = { successCount: 0, failureCount: 0, totalDurationMs: 0 };
      this.counters.set(useCaseName, counter);
    }
    return counter;
  }
}
