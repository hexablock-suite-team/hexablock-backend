import { IUseCase } from '../../../../shared/ports/in';
import { GetPlayerProgressQuery, GetPlayerProgressResult } from './ProgressTypes';

export const GET_PLAYER_PROGRESS_USE_CASE = Symbol('IGetPlayerProgressUseCase');

export type IGetPlayerProgressUseCase = IUseCase<GetPlayerProgressQuery, GetPlayerProgressResult>;
