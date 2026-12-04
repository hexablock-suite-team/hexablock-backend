import { Global, Module } from '@nestjs/common';
import { CLOCK_PORT, ID_GENERATOR_PORT, LOGGER_PORT } from './ports/out';
import { CryptoUuidGenerator, NestLoggerAdapter, SystemClock } from './infrastructure/out';

@Global()
@Module({
  providers: [
    { provide: CLOCK_PORT, useClass: SystemClock },
    { provide: LOGGER_PORT, useClass: NestLoggerAdapter },
    { provide: ID_GENERATOR_PORT, useClass: CryptoUuidGenerator },
  ],
  exports: [CLOCK_PORT, LOGGER_PORT, ID_GENERATOR_PORT],
})
export class SharedModule {}
