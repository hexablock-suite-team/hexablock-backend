import { UserId } from '../../../../../shared/core/domain';
import { LeaderboardEntry } from '../value-objects/LeaderboardEntry';
import { Score } from '../value-objects/Score';

export interface LeaderboardCandidate {
  readonly userId: UserId;
  readonly username: string;
  readonly score: Score;
  readonly achievedAt: Date;
}

/**
 * Deterministic leaderboard ranking & tie-breaker policy (`UC-017`, `BR-017-3`, `RF-012`):
 * excludes `score === 0` and orders by `score DESC, achievedAt ASC, userId ASC`.
 */
export class LeaderboardTieBreakerPolicy {
  public static isEligible(score: Score): boolean {
    return score.value > 0;
  }

  public static compare(a: LeaderboardCandidate, b: LeaderboardCandidate): number {
    if (b.score.value !== a.score.value) {
      return b.score.value - a.score.value;
    }

    const timeDiff = a.achievedAt.getTime() - b.achievedAt.getTime();
    if (timeDiff !== 0) {
      return timeDiff;
    }

    if (a.userId.value < b.userId.value) {
      return -1;
    }
    if (a.userId.value > b.userId.value) {
      return 1;
    }
    return 0;
  }

  public static rankCandidates(candidates: readonly LeaderboardCandidate[]): LeaderboardEntry[] {
    const sorted = candidates
      .filter((candidate) => LeaderboardTieBreakerPolicy.isEligible(candidate.score))
      .slice()
      .sort(LeaderboardTieBreakerPolicy.compare);

    return sorted.map((candidate, index) =>
      LeaderboardEntry.create({
        rank: index + 1,
        userId: candidate.userId,
        username: candidate.username,
        score: candidate.score,
        achievedAt: candidate.achievedAt,
      }),
    );
  }
}
