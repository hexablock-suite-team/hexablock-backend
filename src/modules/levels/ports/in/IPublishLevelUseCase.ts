import { IUseCase } from '../../../../shared/ports/in';
import { LevelDefinitionSnapshot } from '../../core/domain';
import { PublishLevelCommand } from './ManageLevelsTypes';

export const PUBLISH_LEVEL_USE_CASE = Symbol('PUBLISH_LEVEL_USE_CASE');

export type IPublishLevelUseCase = IUseCase<PublishLevelCommand, LevelDefinitionSnapshot>;
