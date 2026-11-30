import { Global, Module } from '@nestjs/common';
import { CLOCK_PORT, ID_GENERATOR_PORT, LOGGER_PORT } from '../../application';
import { SystemClock } from '../clock/SystemClock';
import { CryptoUuidGenerator } from '../id/CryptoUuidGenerator';
import { NestConsoleLoggerAdapter } from '../logging/NestConsoleLoggerAdapter';

@Global()
@Module({
  providers: [
    {
      provide: CLOCK_PORT,
      useClass: SystemClock,
    },
    {
      provide: LOGGER_PORT,
      useClass: NestConsoleLoggerAdapter,
    },
    {
      provide: ID_GENERATOR_PORT,
      useClass: CryptoUuidGenerator,
    },
  ],
  exports: [CLOCK_PORT, LOGGER_PORT, ID_GENERATOR_PORT],
})
export class SharedModule {}
