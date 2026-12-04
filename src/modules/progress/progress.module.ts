import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GameVariantRegistry } from '../../shared/core/domain';
import { CLOCK_PORT, IClock } from '../../shared/ports/out';
import { provideUseCaseWithAop } from '../../shared/shared.module';
import { IdentityModule } from '../identity/identity.module';
import { GetPlayerProgressUseCase, SyncProgressUseCase } from './core/application';
import { ProgressController } from './infrastructure/in';
import {
  PlayerLevelRecordOrmEntity,
  PlayerProgressOrmEntity,
  PostgresPlayerProgressRepository,
} from './infrastructure/out';
import { GET_PLAYER_PROGRESS_USE_CASE, SYNC_PROGRESS_USE_CASE } from './ports/in';
import { IPlayerProgressRepository, PLAYER_PROGRESS_REPOSITORY_PORT } from './ports/out';

const GAME_VARIANT_REGISTRY_TOKEN = Symbol('GameVariantRegistry');

@Module({
  imports: [
    IdentityModule,
    TypeOrmModule.forFeature([PlayerProgressOrmEntity, PlayerLevelRecordOrmEntity]),
  ],
  controllers: [ProgressController],
  providers: [
    {
      provide: GAME_VARIANT_REGISTRY_TOKEN,
      useFactory: () => GameVariantRegistry.createDefault(),
    },
    {
      provide: PLAYER_PROGRESS_REPOSITORY_PORT,
      useClass: PostgresPlayerProgressRepository,
    },
    provideUseCaseWithAop({
      provide: SYNC_PROGRESS_USE_CASE,
      name: 'SyncProgressUseCase',
      audit: false,
      inject: [PLAYER_PROGRESS_REPOSITORY_PORT, GAME_VARIANT_REGISTRY_TOKEN, CLOCK_PORT],
      useFactory: (
        repository: IPlayerProgressRepository,
        registry: GameVariantRegistry,
        clock: IClock,
      ) => new SyncProgressUseCase(repository, registry, clock),
    }),
    provideUseCaseWithAop({
      provide: GET_PLAYER_PROGRESS_USE_CASE,
      name: 'GetPlayerProgressUseCase',
      audit: false,
      inject: [PLAYER_PROGRESS_REPOSITORY_PORT, GAME_VARIANT_REGISTRY_TOKEN],
      useFactory: (repository: IPlayerProgressRepository, registry: GameVariantRegistry) =>
        new GetPlayerProgressUseCase(repository, registry),
    }),
  ],
  exports: [PLAYER_PROGRESS_REPOSITORY_PORT],
})
export class ProgressModule {}
