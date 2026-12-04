import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { IdentityModule } from './modules/identity/identity.module';
import { LevelsModule } from './modules/levels/levels.module';
import { ProgressModule } from './modules/progress/progress.module';
import { HealthController } from './shared/infrastructure/in';
import { DatabaseModule } from './shared/infrastructure/out/persistence/database.module';
import { SharedModule } from './shared/shared.module';

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : fallback;
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => [
        {
          ttl: parsePositiveInt(config.get<string>('THROTTLE_TTL_MS'), 60000),
          limit: parsePositiveInt(config.get<string>('THROTTLE_LIMIT'), 120),
        },
      ],
    }),
    SharedModule,
    DatabaseModule,
    IdentityModule,
    ProgressModule,
    LevelsModule,
  ],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
