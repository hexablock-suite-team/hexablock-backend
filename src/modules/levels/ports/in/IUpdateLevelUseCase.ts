import { IUseCase } from '../../../../shared/ports/in';
import { LevelDefinitionSnapshot } from '../../core/domain';
import { UpdateLevelCommand } from './ManageLevelsTypes';

export const UPDATE_LEVEL_USE_CASE = Symbol('UPDATE_LEVEL_USE_CASE');

export type IUpdateLevelUseCase = IUseCase<UpdateLevelCommand, LevelDefinitionSnapshot>;
