import { GameId, UserId } from '../../../../shared/core/domain';
import { PlayerProgress } from '../../core/domain';

export const PLAYER_PROGRESS_REPOSITORY_PORT = Symbol('IPlayerProgressRepository');

export interface IPlayerProgressRepository {
  findByUserAndGame(userId: UserId, gameId: GameId): Promise<PlayerProgress | null>;
  findAllByUser(userId: UserId): Promise<PlayerProgress[]>;
  syncInTransaction(
    userId: UserId,
    gameId: GameId,
    mergeFn: (current: PlayerProgress) => PlayerProgress,
  ): Promise<PlayerProgress>;
}
