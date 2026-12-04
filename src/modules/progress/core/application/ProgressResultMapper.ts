import { PlayerProgressResult } from '../../ports/in';
import { PlayerProgress } from '../domain';

export function toPlayerProgressResult(progress: PlayerProgress): PlayerProgressResult {
  return {
    userId: progress.userId.value,
    gameId: progress.gameId.value,
    bestScore: progress.bestScore.value,
    achievedAt: progress.achievedAt ? progress.achievedAt.toISOString() : null,
    updatedAt: progress.updatedAt ? progress.updatedAt.toISOString() : null,
    levelRecords: progress.levelRecords.map((record) => ({
      levelNumber: record.levelNumber.value,
      stars: record.stars.value,
      bestScore: record.bestScore.value,
      fewestMoves: record.fewestMoves,
      shortestTimeMs: record.shortestTimeMs,
      achievedAt: record.achievedAt ? record.achievedAt.toISOString() : null,
    })),
  };
}
