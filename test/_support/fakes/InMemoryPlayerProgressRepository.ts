import { PlayerProgress } from '../../../src/modules/progress/core/domain';
import { IPlayerProgressRepository } from '../../../src/modules/progress/ports/out';
import { GameId, UserId } from '../../../src/shared/core/domain';

/**
 * Hand-written in-memory Driven Port fake for `IPlayerProgressRepository` (`ADR-0007`).
 */
export class InMemoryPlayerProgressRepository implements IPlayerProgressRepository {
  private readonly store = new Map<string, PlayerProgress>();

  private static key(userId: UserId, gameId: GameId): string {
    return `${userId.value}::${gameId.value}`;
  }

  public seed(progress: PlayerProgress): void {
    this.store.set(
      InMemoryPlayerProgressRepository.key(progress.userId, progress.gameId),
      progress,
    );
  }

  public listAll(): PlayerProgress[] {
    return Array.from(this.store.values());
  }

  public async findByUserAndGame(userId: UserId, gameId: GameId): Promise<PlayerProgress | null> {
    return this.store.get(InMemoryPlayerProgressRepository.key(userId, gameId)) ?? null;
  }

  public async findAllByUser(userId: UserId): Promise<PlayerProgress[]> {
    const results: PlayerProgress[] = [];
    for (const progress of this.store.values()) {
      if (progress.userId.equals(userId)) {
        results.push(progress);
      }
    }
    return results;
  }

  public async syncInTransaction(
    userId: UserId,
    gameId: GameId,
    mergeFn: (current: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress> {
    const key = InMemoryPlayerProgressRepository.key(userId, gameId);
    const current = this.store.get(key) ?? PlayerProgress.zero(userId, gameId);
    const next = mergeFn(current);
    this.store.set(key, next);
    return next;
  }
}
