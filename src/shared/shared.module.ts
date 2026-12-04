import { FactoryProvider, Global, InjectionToken, Module } from '@nestjs/common';
import { decorateUseCase } from './core/application';
import {
  AuditLoggerAdapter,
  CryptoUuidGenerator,
  InMemoryMetricsAdapter,
  NestLoggerAdapter,
  SystemClock,
} from './infrastructure/out';
import { IUseCase } from './ports/in';
import {
  AUDIT_PORT,
  CLOCK_PORT,
  IAuditPort,
  IClock,
  ID_GENERATOR_PORT,
  ILoggerPort,
  IMetricsPort,
  LOGGER_PORT,
  METRICS_PORT,
} from './ports/out';

export interface ProvideUseCaseWithAopOptions<TCommand, TResult> {
  readonly provide: InjectionToken;
  readonly name: string;
  readonly inject: InjectionToken[];
  readonly useFactory: (...deps: never[]) => IUseCase<TCommand, TResult>;
  readonly audit?: boolean;
}

/**
 * Shared NestJS DI helper (`RNF-08`, `Q18`) wrapping every Driving Port in:
 * `ErrorHandling -> Logging (with redaction) -> Metrics -> [Audit] -> ConcreteUseCase`.
 */
export function provideUseCaseWithAop<TCommand, TResult>(
  options: ProvideUseCaseWithAopOptions<TCommand, TResult>,
): FactoryProvider<IUseCase<TCommand, TResult>> {
  const baseDeps: InjectionToken[] = [LOGGER_PORT, CLOCK_PORT, METRICS_PORT];
  if (options.audit) {
    baseDeps.push(AUDIT_PORT);
  }

  return {
    provide: options.provide,
    inject: [...baseDeps, ...options.inject],
    useFactory: (
      logger: ILoggerPort,
      clock: IClock,
      metrics: IMetricsPort,
      ...rest: unknown[]
    ): IUseCase<TCommand, TResult> => {
      const audit = options.audit ? (rest[0] as IAuditPort) : undefined;
      const customDeps = options.audit ? rest.slice(1) : rest;
      const concrete = options.useFactory(...(customDeps as never[]));
      return decorateUseCase({
        name: options.name,
        useCase: concrete,
        logger,
        clock,
        metrics,
        audit,
      });
    },
  };
}

@Global()
@Module({
  providers: [
    { provide: CLOCK_PORT, useClass: SystemClock },
    { provide: LOGGER_PORT, useClass: NestLoggerAdapter },
    { provide: ID_GENERATOR_PORT, useClass: CryptoUuidGenerator },
    { provide: METRICS_PORT, useClass: InMemoryMetricsAdapter },
    { provide: AUDIT_PORT, useClass: AuditLoggerAdapter },
  ],
  exports: [CLOCK_PORT, LOGGER_PORT, ID_GENERATOR_PORT, METRICS_PORT, AUDIT_PORT],
})
export class SharedModule {}
