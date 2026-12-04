import { GameId, GameVariantRegistry, UserId } from '../../../../shared/core/domain';
import {
  GetPlayerProgressQuery,
  GetPlayerProgressResult,
  IGetPlayerProgressUseCase,
} from '../../ports/in';
import { IPlayerProgressRepository } from '../../ports/out';
import { PlayerProgress, ProgressFactory } from '../domain';
import { toPlayerProgressResult } from './ProgressResultMapper';

/**
 * Hydrates single-variant or all-variant `PlayerProgress` with deterministic zero-state snapshots
 * for unsynced registered variants (`UC-016`).
 */
export class GetPlayerProgressUseCase implements IGetPlayerProgressUseCase {
  constructor(
    private readonly repository: IPlayerProgressRepository,
    private readonly registry: GameVariantRegistry,
  ) {}

  public async execute(query: GetPlayerProgressQuery): Promise<GetPlayerProgressResult> {
    const userId = UserId.of(query.userId);

    if (query.gameId !== undefined && query.gameId !== '') {
      const gameId = GameId.of(query.gameId);
      this.registry.getDescriptor(gameId);
      const existing = await this.repository.findByUserAndGame(userId, gameId);
      const progress = existing ?? ProgressFactory.createZeroSnapshot(userId, gameId);
      return { items: [toPlayerProgressResult(progress)] };
    }

    const persisted = await this.repository.findAllByUser(userId);
    const byGameId = new Map<string, PlayerProgress>();
    for (const entry of persisted) {
      byGameId.set(entry.gameId.value, entry);
    }

    const snapshots = ProgressFactory.createAllZeroSnapshots(userId, this.registry);
    const items = snapshots.map((zero) =>
      toPlayerProgressResult(byGameId.get(zero.gameId.value) ?? zero),
    );

    return { items };
  }
}
