/**
 * Clock abstraction (`ADR-0002`, `ADR-0004`) to keep domain and application logic
 * deterministic in tests via `FixedClock`.
 */
export interface IClock {
  now(): Date;
  nowMs(): number;
}

export const CLOCK_PORT = Symbol('IClock');
