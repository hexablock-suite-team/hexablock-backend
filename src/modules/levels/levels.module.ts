import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GameVariantRegistry } from '../../shared/core/domain';
import { CLOCK_PORT, IClock } from '../../shared/ports/out';
import { provideUseCaseWithAop } from '../../shared/shared.module';
import { IdentityModule } from '../identity/identity.module';
import { ListLevelsUseCase, PublishLevelUseCase, UpdateLevelUseCase } from './core/application';
import { createLevelsVariantRegistry } from './core/domain';
import { LevelsController } from './infrastructure/in';
import { HexaFitLevelsSeeder, LevelOrmEntity, PostgresLevelRepository } from './infrastructure/out';
import { LIST_LEVELS_USE_CASE, PUBLISH_LEVEL_USE_CASE, UPDATE_LEVEL_USE_CASE } from './ports/in';
import { ILevelRepository, LEVEL_REPOSITORY_PORT } from './ports/out';

const LEVELS_VARIANT_REGISTRY = Symbol('LEVELS_VARIANT_REGISTRY');

@Module({
  imports: [TypeOrmModule.forFeature([LevelOrmEntity]), IdentityModule],
  controllers: [LevelsController],
  providers: [
    { provide: LEVEL_REPOSITORY_PORT, useClass: PostgresLevelRepository },
    {
      provide: LEVELS_VARIANT_REGISTRY,
      useFactory: (): GameVariantRegistry => createLevelsVariantRegistry(),
    },
    provideUseCaseWithAop({
      provide: LIST_LEVELS_USE_CASE,
      name: 'ListLevelsUseCase',
      audit: false,
      inject: [LEVEL_REPOSITORY_PORT, LEVELS_VARIANT_REGISTRY],
      useFactory: (levelRepository: ILevelRepository, variantRegistry: GameVariantRegistry) =>
        new ListLevelsUseCase(levelRepository, variantRegistry),
    }),
    provideUseCaseWithAop({
      provide: PUBLISH_LEVEL_USE_CASE,
      name: 'PublishLevelUseCase',
      audit: true,
      inject: [LEVEL_REPOSITORY_PORT, LEVELS_VARIANT_REGISTRY, CLOCK_PORT],
      useFactory: (
        levelRepository: ILevelRepository,
        variantRegistry: GameVariantRegistry,
        clock: IClock,
      ) => new PublishLevelUseCase(levelRepository, variantRegistry, clock),
    }),
    provideUseCaseWithAop({
      provide: UPDATE_LEVEL_USE_CASE,
      name: 'UpdateLevelUseCase',
      audit: true,
      inject: [LEVEL_REPOSITORY_PORT, LEVELS_VARIANT_REGISTRY, CLOCK_PORT],
      useFactory: (
        levelRepository: ILevelRepository,
        variantRegistry: GameVariantRegistry,
        clock: IClock,
      ) => new UpdateLevelUseCase(levelRepository, variantRegistry, clock),
    }),
    HexaFitLevelsSeeder,
  ],
  exports: [LEVEL_REPOSITORY_PORT, HexaFitLevelsSeeder],
})
export class LevelsModule {}
