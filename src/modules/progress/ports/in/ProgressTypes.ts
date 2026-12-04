import { ActiveGameIdLiteral } from '../../../../shared/core/domain';

export interface LevelRecordSyncInput {
  readonly levelNumber: number;
  readonly stars: number;
  readonly bestScore: number;
  readonly fewestMoves?: number | null;
  readonly shortestTimeMs?: number | null;
}

export interface SyncProgressCommand {
  readonly userId: string;
  readonly gameId: string;
  readonly bestScore?: number;
  readonly levelRecords?: readonly LevelRecordSyncInput[];
}

export interface GetPlayerProgressQuery {
  readonly userId: string;
  readonly gameId?: string;
}

export interface LevelRecordResult {
  readonly levelNumber: number;
  readonly stars: number;
  readonly bestScore: number;
  readonly fewestMoves: number | null;
  readonly shortestTimeMs: number | null;
  readonly achievedAt: string | null;
}

export interface PlayerProgressResult {
  readonly userId: string;
  readonly gameId: ActiveGameIdLiteral;
  readonly bestScore: number;
  readonly achievedAt: string | null;
  readonly updatedAt: string | null;
  readonly levelRecords: readonly LevelRecordResult[];
}

export interface GetPlayerProgressResult {
  readonly items: readonly PlayerProgressResult[];
}
