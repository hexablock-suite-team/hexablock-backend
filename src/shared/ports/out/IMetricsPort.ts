export interface IMetricsPort {
  recordSuccess(useCaseName: string, durationMs: number): void;
  recordFailure(useCaseName: string, errorCode: string, durationMs: number): void;
}

export const METRICS_PORT = Symbol('IMetricsPort');
