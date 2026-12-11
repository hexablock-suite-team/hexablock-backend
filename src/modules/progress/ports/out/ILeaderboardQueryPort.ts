import { GameId, UserId } from '../../../../shared/core/domain';
import { LeaderboardEntry, LevelNumber } from '../../core/domain';

export const LEADERBOARD_QUERY_PORT = Symbol('ILeaderboardQueryPort');

export interface LeaderboardQueryParams {
  readonly callerUserId: UserId | null;
  readonly gameId: GameId;
  readonly levelNumber: LevelNumber | null;
  readonly limit: number;
  readonly offset: number;
}

export interface LeaderboardQueryResult {
  readonly totalEntries: number;
  readonly entries: readonly LeaderboardEntry[];
  readonly currentPlayer: LeaderboardEntry | null;
}

export interface ILeaderboardQueryPort {
  queryLeaderboard(params: LeaderboardQueryParams): Promise<LeaderboardQueryResult>;
}
