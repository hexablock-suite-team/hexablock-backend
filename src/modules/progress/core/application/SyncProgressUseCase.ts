import { GameId, GameVariantRegistry, UserId } from '../../../../shared/core/domain';
import { IClock } from '../../../../shared/ports/out';
import { ISyncProgressUseCase, PlayerProgressResult, SyncProgressCommand } from '../../ports/in';
import { IPlayerProgressRepository } from '../../ports/out';
import { LevelNumber, LevelRecord, Score, Stars } from '../domain';
import { toPlayerProgressResult } from './ProgressResultMapper';

/**
 * Synchronizes monotonic `PlayerProgress` for one `(userId, gameId)` aggregate (`UC-016`, `BR-G3`).
 * Delegates variant-specific rules to `GameVariantRegistry` and serializes via repository transaction.
 */
export class SyncProgressUseCase implements ISyncProgressUseCase {
  constructor(
    private readonly repository: IPlayerProgressRepository,
    private readonly registry: GameVariantRegistry,
    private readonly clock: IClock,
  ) {}

  public async execute(command: SyncProgressCommand): Promise<PlayerProgressResult> {
    const userId = UserId.of(command.userId);
    const gameId = GameId.of(command.gameId);
    const descriptor = this.registry.getDescriptor(gameId);

    const incomingBestScore =
      command.bestScore !== undefined ? Score.of(command.bestScore) : undefined;
    const incomingLevelRecords = (command.levelRecords ?? []).map((item) =>
      LevelRecord.incoming({
        levelNumber: LevelNumber.of(item.levelNumber),
        stars: Stars.of(item.stars),
        bestScore: Score.of(item.bestScore),
        fewestMoves: item.fewestMoves ?? null,
        shortestTimeMs: item.shortestTimeMs ?? null,
      }),
    );

    const now = this.clock.now();

    const saved = await this.repository.syncInTransaction(userId, gameId, (current) =>
      current.merge(
        {
          bestScore: incomingBestScore,
          levelRecords: incomingLevelRecords,
        },
        descriptor,
        now,
      ),
    );

    return toPlayerProgressResult(saved);
  }
}
