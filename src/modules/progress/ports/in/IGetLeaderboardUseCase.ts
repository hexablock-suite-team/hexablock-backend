import { IUseCase } from '../../../../shared/ports/in';
import { GetLeaderboardQuery, GetLeaderboardResult } from './LeaderboardTypes';

export const GET_LEADERBOARD_USE_CASE = Symbol('IGetLeaderboardUseCase');

export type IGetLeaderboardUseCase = IUseCase<GetLeaderboardQuery, GetLeaderboardResult>;
