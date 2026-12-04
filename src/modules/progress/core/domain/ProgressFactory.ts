import { GameId, GameVariantRegistry, UserId } from '../../../../shared/core/domain';
import { PlayerProgress } from './entities/PlayerProgress';

export class ProgressFactory {
  public static createZeroSnapshot(userId: UserId, gameId: GameId): PlayerProgress {
    return PlayerProgress.zero(userId, gameId);
  }

  public static createAllZeroSnapshots(
    userId: UserId,
    registry: GameVariantRegistry,
  ): PlayerProgress[] {
    return registry
      .supportedGameIds()
      .map((gameId) => ProgressFactory.createZeroSnapshot(userId, gameId));
  }
}
