import { ActiveGameIdLiteral } from '../../../../shared/core/domain';

export interface GetLeaderboardQuery {
  readonly callerUserId?: string | null;
  readonly gameId: string;
  readonly levelNumber?: number;
  readonly limit?: number;
  readonly offset?: number;
}

export interface LeaderboardEntryResult {
  readonly rank: number;
  readonly userId: string;
  readonly username: string;
  readonly score: number;
  readonly achievedAt: string;
}

export interface GetLeaderboardResult {
  readonly gameId: ActiveGameIdLiteral;
  readonly levelNumber: number | null;
  readonly totalEntries: number;
  readonly entries: readonly LeaderboardEntryResult[];
  readonly currentPlayer: LeaderboardEntryResult | null;
}
