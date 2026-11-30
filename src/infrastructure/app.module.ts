import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { HealthController } from '../adapters';
import { CLOCK_PORT } from '../application';
import { SystemClock } from './clock/SystemClock';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
  ],
  controllers: [HealthController],
  providers: [
    {
      provide: CLOCK_PORT,
      useClass: SystemClock,
    },
  ],
  exports: [CLOCK_PORT],
})
export class AppModule {}
