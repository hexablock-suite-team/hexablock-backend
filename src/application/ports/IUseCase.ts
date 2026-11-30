/**
 * Generic use-case contract (`RNF-08`, `ADR-0003`).
 * Cross-cutting concerns (logging, performance metrics, caching, authorization)
 * wrap this interface via the Decorator / Proxy pattern without external AOP libraries.
 */
export interface IUseCase<TInput, TOutput> {
  execute(input: TInput): Promise<TOutput>;
}
