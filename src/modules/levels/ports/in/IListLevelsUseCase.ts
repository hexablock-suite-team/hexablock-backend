import { IUseCase } from '../../../../shared/ports/in';
import { ListLevelsCommand, ListLevelsResult } from './ListLevelsTypes';

export const LIST_LEVELS_USE_CASE = Symbol('LIST_LEVELS_USE_CASE');

export type IListLevelsUseCase = IUseCase<ListLevelsCommand, ListLevelsResult>;
