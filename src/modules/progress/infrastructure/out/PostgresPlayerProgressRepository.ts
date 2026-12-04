import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { GameId, InvalidOrExpiredSessionError, UserId } from '../../../../shared/core/domain';
import { PlayerProgress } from '../../core/domain';
import { IPlayerProgressRepository } from '../../ports/out';
import { PlayerLevelRecordOrmEntity } from './PlayerLevelRecordOrmEntity';
import { PlayerProgressOrmEntity } from './PlayerProgressOrmEntity';
import { ProgressMapper } from './ProgressMapper';

const PG_FOREIGN_KEY_VIOLATION = '23503';

function pgErrorCode(error: unknown): string {
  if (!(error instanceof QueryFailedError)) {
    return '';
  }
  return (error.driverError as { code?: string } | undefined)?.code ?? '';
}

@Injectable()
export class PostgresPlayerProgressRepository implements IPlayerProgressRepository {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(PlayerProgressOrmEntity)
    private readonly progressRepo: Repository<PlayerProgressOrmEntity>,
    @InjectRepository(PlayerLevelRecordOrmEntity)
    private readonly levelRecordRepo: Repository<PlayerLevelRecordOrmEntity>,
  ) {}

  public async findByUserAndGame(userId: UserId, gameId: GameId): Promise<PlayerProgress | null> {
    const progressRow = await this.progressRepo.findOne({
      where: { userId: userId.value, gameId: gameId.value },
    });
    if (!progressRow) {
      return null;
    }

    const levelRows = await this.levelRecordRepo.find({
      where: { userId: userId.value, gameId: gameId.value },
      order: { levelNumber: 'ASC' },
    });

    return ProgressMapper.toDomain(progressRow, levelRows);
  }

  public async findAllByUser(userId: UserId): Promise<PlayerProgress[]> {
    const progressRows = await this.progressRepo.find({
      where: { userId: userId.value },
    });
    if (progressRows.length === 0) {
      return [];
    }

    const levelRows = await this.levelRecordRepo.find({
      where: { userId: userId.value },
      order: { levelNumber: 'ASC' },
    });

    const levelsByGame = new Map<string, PlayerLevelRecordOrmEntity[]>();
    for (const row of levelRows) {
      const list = levelsByGame.get(row.gameId) ?? [];
      list.push(row);
      levelsByGame.set(row.gameId, list);
    }

    return progressRows.map((row) =>
      ProgressMapper.toDomain(row, levelsByGame.get(row.gameId) ?? []),
    );
  }

  public async syncInTransaction(
    userId: UserId,
    gameId: GameId,
    mergeFn: (current: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        // Ensure parent row exists so SELECT ... FOR UPDATE serializes concurrent first-time syncs.
        await manager.query(
          `INSERT INTO "player_progress" ("user_id", "game_id", "best_score", "achieved_at", "updated_at")
           VALUES ($1, $2, 0, NULL, NOW())
           ON CONFLICT ("user_id", "game_id") DO NOTHING`,
          [userId.value, gameId.value],
        );

        const lockedRows = (await manager.query(
          `SELECT "user_id" AS "userId", "game_id" AS "gameId", "best_score" AS "bestScore",
                  "achieved_at" AS "achievedAt", "updated_at" AS "updatedAt"
           FROM "player_progress"
           WHERE "user_id" = $1 AND "game_id" = $2
           FOR UPDATE`,
          [userId.value, gameId.value],
        )) as PlayerProgressOrmEntity[];

        const levelRows = (await manager.query(
          `SELECT "user_id" AS "userId", "game_id" AS "gameId", "level_number" AS "levelNumber",
                  "stars", "best_score" AS "bestScore", "fewest_moves" AS "fewestMoves",
                  "shortest_time_ms" AS "shortestTimeMs", "achieved_at" AS "achievedAt"
           FROM "player_level_records"
           WHERE "user_id" = $1 AND "game_id" = $2
           ORDER BY "level_number" ASC`,
          [userId.value, gameId.value],
        )) as PlayerLevelRecordOrmEntity[];

        const current = ProgressMapper.toDomain(lockedRows[0], levelRows);
        const next = mergeFn(current);
        const { progressRow, levelRecordRows } = ProgressMapper.toPersistence(next);

        await manager.query(
          `UPDATE "player_progress"
           SET "best_score" = $3, "achieved_at" = $4, "updated_at" = $5
           WHERE "user_id" = $1 AND "game_id" = $2`,
          [
            progressRow.userId,
            progressRow.gameId,
            progressRow.bestScore,
            progressRow.achievedAt,
            progressRow.updatedAt,
          ],
        );

        for (const record of levelRecordRows) {
          await manager.query(
            `INSERT INTO "player_level_records" (
               "user_id", "game_id", "level_number", "stars", "best_score",
               "fewest_moves", "shortest_time_ms", "achieved_at"
             )
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
             ON CONFLICT ("user_id", "game_id", "level_number")
             DO UPDATE SET
               "stars" = EXCLUDED."stars",
               "best_score" = EXCLUDED."best_score",
               "fewest_moves" = EXCLUDED."fewest_moves",
               "shortest_time_ms" = EXCLUDED."shortest_time_ms",
               "achieved_at" = EXCLUDED."achieved_at"`,
            [
              record.userId,
              record.gameId,
              record.levelNumber,
              record.stars,
              record.bestScore,
              record.fewestMoves,
              record.shortestTimeMs,
              record.achievedAt,
            ],
          );
        }

        return next;
      });
    } catch (error: unknown) {
      if (pgErrorCode(error) === PG_FOREIGN_KEY_VIOLATION) {
        throw new InvalidOrExpiredSessionError();
      }
      throw error;
    }
  }
}
