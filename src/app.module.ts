import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { IdentityModule } from './modules/identity/identity.module';
import { HealthController } from './shared/infrastructure/in';
import { DatabaseModule } from './shared/infrastructure/out/persistence/database.module';
import { SharedModule } from './shared/shared.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 60 }]),
    SharedModule,
    DatabaseModule,
    IdentityModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
