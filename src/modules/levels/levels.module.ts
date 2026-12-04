import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GameVariantRegistry } from '../../shared/core/domain';
import { provideUseCaseWithAop } from '../../shared/shared.module';
import { ListLevelsUseCase } from './core/application';
import { createLevelsVariantRegistry } from './core/domain';
import { LevelsController } from './infrastructure/in';
import { HexaFitLevelsSeeder, LevelOrmEntity, PostgresLevelRepository } from './infrastructure/out';
import { LIST_LEVELS_USE_CASE } from './ports/in';
import { ILevelRepository, LEVEL_REPOSITORY_PORT } from './ports/out';

const LEVELS_VARIANT_REGISTRY = Symbol('LEVELS_VARIANT_REGISTRY');

@Module({
  imports: [TypeOrmModule.forFeature([LevelOrmEntity])],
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
    HexaFitLevelsSeeder,
  ],
  exports: [LEVEL_REPOSITORY_PORT, HexaFitLevelsSeeder],
})
export class LevelsModule {}
