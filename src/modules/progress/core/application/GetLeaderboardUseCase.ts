import {
  GameId,
  GameVariantRegistry,
  UnsupportedVariantOperationError,
  UserId,
  ValidationDomainError,
} from '../../../../shared/core/domain';
import {
  GetLeaderboardQuery,
  GetLeaderboardResult,
  IGetLeaderboardUseCase,
  LeaderboardEntryResult,
} from '../../ports/in';
import { ILeaderboardQueryPort } from '../../ports/out';
import { LeaderboardEntry, LevelNumber } from '../domain';

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;
const DEFAULT_OFFSET = 0;

function validatePagination(
  rawLimit: number | undefined,
  rawOffset: number | undefined,
): { limit: number; offset: number } {
  const limit = rawLimit ?? DEFAULT_LIMIT;
  const offset = rawOffset ?? DEFAULT_OFFSET;

  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_LIMIT) {
    throw new ValidationDomainError(`limit must be an integer between 1 and ${MAX_LIMIT}.`);
  }
  if (!Number.isInteger(offset) || offset < 0) {
    throw new ValidationDomainError('offset must be an integer >= 0.');
  }

  return { limit, offset };
}

function toEntryResult(entry: LeaderboardEntry): LeaderboardEntryResult {
  return {
    rank: entry.rank,
    userId: entry.userId.value,
    username: entry.username,
    score: entry.score.value,
    achievedAt: entry.achievedAt.toISOString(),
  };
}

/**
 * Queries global or per-level leaderboard rankings with caller standing (`UC-017`, `RF-012`).
 */
export class GetLeaderboardUseCase implements IGetLeaderboardUseCase {
  constructor(
    private readonly leaderboardQueryPort: ILeaderboardQueryPort,
    private readonly registry: GameVariantRegistry,
  ) {}

  public async execute(query: GetLeaderboardQuery): Promise<GetLeaderboardResult> {
    const callerUserId = query.callerUserId ? UserId.of(query.callerUserId) : null;
    const gameId = GameId.of(query.gameId);
    const descriptor = this.registry.getDescriptor(gameId);

    let levelNumber: LevelNumber | null = null;
    if (query.levelNumber !== undefined && query.levelNumber !== null) {
      if (!descriptor.supportsPerLevelLeaderboard) {
        throw new UnsupportedVariantOperationError(
          `Variant '${gameId.value}' does not support per-level leaderboards.`,
        );
      }
      levelNumber = LevelNumber.of(query.levelNumber);
    }

    const { limit, offset } = validatePagination(query.limit, query.offset);
    const result = await this.leaderboardQueryPort.queryLeaderboard({
      callerUserId,
      gameId,
      levelNumber,
      limit,
      offset,
    });

    return {
      gameId: gameId.value,
      levelNumber: levelNumber ? levelNumber.value : null,
      totalEntries: result.totalEntries,
      entries: result.entries.map(toEntryResult),
      currentPlayer: result.currentPlayer ? toEntryResult(result.currentPlayer) : null,
    };
  }
}
