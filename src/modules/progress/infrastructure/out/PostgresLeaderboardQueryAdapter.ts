import { Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { UserId } from '../../../../shared/core/domain';
import { LeaderboardEntry, Score } from '../../core/domain';
import {
  ILeaderboardQueryPort,
  LeaderboardQueryParams,
  LeaderboardQueryResult,
} from '../../ports/out';

interface RawLeaderboardRow {
  totalEntries: number;
  rank: number | null;
  userId: string | null;
  username: string | null;
  score: number | null;
  achievedAt: Date | string | null;
  isCurrentPlayer: boolean | null;
  inPage: boolean | null;
}

function toDomainEntry(row: RawLeaderboardRow): LeaderboardEntry {
  return LeaderboardEntry.create({
    rank: Number(row.rank),
    userId: UserId.of(row.userId as string),
    username: row.username as string,
    score: Score.of(Number(row.score)),
    achievedAt:
      row.achievedAt instanceof Date ? row.achievedAt : new Date(row.achievedAt as string),
  });
}

/**
 * Read-only PostgreSQL 16 adapter for `ILeaderboardQueryPort` (`UC-017`, `BR-G4`).
 * Resolves `username` via SQL `JOIN` against `users` without cross-module `identity` imports.
 */
@Injectable()
export class PostgresLeaderboardQueryAdapter implements ILeaderboardQueryPort {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  public async queryLeaderboard(params: LeaderboardQueryParams): Promise<LeaderboardQueryResult> {
    const isPerLevel = params.levelNumber !== null;
    const sourceTable = isPerLevel ? '"player_level_records"' : '"player_progress"';
    const extraFilter = isPerLevel ? ' AND p."level_number" = $5' : '';

    const sql = `
      WITH ranked AS (
        SELECT
          ROW_NUMBER() OVER (
            ORDER BY p."best_score" DESC, p."achieved_at" ASC, p."user_id" ASC
          )::int AS rank,
          p."user_id"::text AS "userId",
          u."username" AS "username",
          p."best_score"::int AS "score",
          p."achieved_at" AS "achievedAt"
        FROM ${sourceTable} p
        INNER JOIN "users" u ON u."id" = p."user_id"
        WHERE p."game_id" = $1
          AND p."best_score" > 0
          ${extraFilter}
      ),
      total AS (
        SELECT COUNT(*)::int AS "totalEntries" FROM ranked
      )
      SELECT
        t."totalEntries",
        r."rank",
        r."userId",
        r."username",
        r."score",
        r."achievedAt",
        ($2::text IS NOT NULL AND r."userId" = $2::text) AS "isCurrentPlayer",
        (r."rank" > $3 AND r."rank" <= $3 + $4) AS "inPage"
      FROM total t
      LEFT JOIN ranked r
        ON (r."rank" > $3 AND r."rank" <= $3 + $4)
        OR ($2::text IS NOT NULL AND r."userId" = $2::text)
      ORDER BY r."rank" ASC NULLS LAST
    `;

    const queryArgs: unknown[] = [
      params.gameId.value,
      params.callerUserId ? params.callerUserId.value : null,
      params.offset,
      params.limit,
    ];
    if (params.levelNumber !== null) {
      queryArgs.push(params.levelNumber.value);
    }

    const rows = (await this.dataSource.query(sql, queryArgs)) as RawLeaderboardRow[];
    const totalEntries = rows.length > 0 ? Number(rows[0].totalEntries) : 0;

    const entries: LeaderboardEntry[] = [];
    let currentPlayer: LeaderboardEntry | null = null;

    for (const row of rows) {
      if (row.rank === null || row.userId === null) {
        continue;
      }
      const entry = toDomainEntry(row);
      if (row.inPage) {
        entries.push(entry);
      }
      if (row.isCurrentPlayer) {
        currentPlayer = entry;
      }
    }

    return {
      totalEntries,
      entries,
      currentPlayer,
    };
  }
}
