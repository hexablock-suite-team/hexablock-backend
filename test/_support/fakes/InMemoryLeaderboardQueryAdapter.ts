import { User } from '../../../src/modules/identity/core/domain';
import {
  LeaderboardCandidate,
  LeaderboardTieBreakerPolicy,
} from '../../../src/modules/progress/core/domain';
import {
  ILeaderboardQueryPort,
  LeaderboardQueryParams,
  LeaderboardQueryResult,
} from '../../../src/modules/progress/ports/out';
import { InMemoryPlayerProgressRepository } from './InMemoryPlayerProgressRepository';

/**
 * Hand-written in-memory Driven Port fake for `ILeaderboardQueryPort` (`ADR-0007`).
 */
export class InMemoryLeaderboardQueryAdapter implements ILeaderboardQueryPort {
  private readonly usernamesByUserId = new Map<string, string>();

  constructor(private readonly progressRepository: InMemoryPlayerProgressRepository) {}

  public registerUser(user: User): void {
    this.usernamesByUserId.set(user.id.value, user.username.value);
  }

  public async queryLeaderboard(params: LeaderboardQueryParams): Promise<LeaderboardQueryResult> {
    const allProgress = this.progressRepository.listAll();
    const candidates: LeaderboardCandidate[] = [];

    for (const progress of allProgress) {
      if (!progress.gameId.equals(params.gameId)) {
        continue;
      }

      const username = this.usernamesByUserId.get(progress.userId.value);
      if (!username) {
        continue;
      }

      if (params.levelNumber === null) {
        if (progress.bestScore.value > 0 && progress.achievedAt !== null) {
          candidates.push({
            userId: progress.userId,
            username,
            score: progress.bestScore,
            achievedAt: progress.achievedAt,
          });
        }
      } else {
        const record = progress.levelRecords.find((r) => r.levelNumber.equals(params.levelNumber!));
        if (record && record.bestScore.value > 0 && record.achievedAt !== null) {
          candidates.push({
            userId: progress.userId,
            username,
            score: record.bestScore,
            achievedAt: record.achievedAt,
          });
        }
      }
    }

    const ranked = LeaderboardTieBreakerPolicy.rankCandidates(candidates);
    const totalEntries = ranked.length;
    const entries = ranked.slice(params.offset, params.offset + params.limit);
    const callerUserId = params.callerUserId;
    const currentPlayer =
      callerUserId !== null
        ? (ranked.find((entry) => entry.userId.equals(callerUserId)) ?? null)
        : null;

    return {
      totalEntries,
      entries,
      currentPlayer,
    };
  }
}
