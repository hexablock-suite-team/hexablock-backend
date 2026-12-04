/**
 * Generic Driving Port contract (`RNF-08`, `ADR-0005`, `ADR-0007`).
 * Cross-cutting concerns (error handling, logging, metrics, audit) wrap this interface
 * via the Decorator / Proxy pattern without external AOP libraries.
 */
export interface IUseCase<TCommand, TResult> {
  execute(command: TCommand): Promise<TResult>;
}
