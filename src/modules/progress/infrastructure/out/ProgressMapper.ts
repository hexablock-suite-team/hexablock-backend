import { GameId, UserId } from '../../../../shared/core/domain';
import { LevelNumber, LevelRecord, PlayerProgress, Score, Stars } from '../../core/domain';
import { PlayerLevelRecordOrmEntity } from './PlayerLevelRecordOrmEntity';
import { PlayerProgressOrmEntity } from './PlayerProgressOrmEntity';

export class ProgressMapper {
  public static toDomain(
    progressRow: PlayerProgressOrmEntity,
    levelRecordRows: readonly PlayerLevelRecordOrmEntity[],
  ): PlayerProgress {
    return PlayerProgress.rehydrate({
      userId: UserId.of(progressRow.userId),
      gameId: GameId.of(progressRow.gameId),
      bestScore: Score.of(progressRow.bestScore),
      achievedAt: progressRow.achievedAt ? new Date(progressRow.achievedAt) : null,
      updatedAt: progressRow.updatedAt ? new Date(progressRow.updatedAt) : null,
      levelRecords: levelRecordRows.map((row) =>
        LevelRecord.rehydrate({
          levelNumber: LevelNumber.of(row.levelNumber),
          stars: Stars.of(row.stars),
          bestScore: Score.of(row.bestScore),
          fewestMoves: row.fewestMoves,
          shortestTimeMs: row.shortestTimeMs,
          achievedAt: row.achievedAt ? new Date(row.achievedAt) : null,
        }),
      ),
    });
  }

  public static toPersistence(progress: PlayerProgress): {
    progressRow: PlayerProgressOrmEntity;
    levelRecordRows: PlayerLevelRecordOrmEntity[];
  } {
    const progressRow = new PlayerProgressOrmEntity();
    progressRow.userId = progress.userId.value;
    progressRow.gameId = progress.gameId.value;
    progressRow.bestScore = progress.bestScore.value;
    progressRow.achievedAt = progress.achievedAt;
    progressRow.updatedAt = progress.updatedAt ?? new Date(0);

    const levelRecordRows = progress.levelRecords.map((record) => {
      const row = new PlayerLevelRecordOrmEntity();
      row.userId = progress.userId.value;
      row.gameId = progress.gameId.value;
      row.levelNumber = record.levelNumber.value;
      row.stars = record.stars.value;
      row.bestScore = record.bestScore.value;
      row.fewestMoves = record.fewestMoves;
      row.shortestTimeMs = record.shortestTimeMs;
      row.achievedAt = record.achievedAt;
      return row;
    });

    return { progressRow, levelRecordRows };
  }
}
