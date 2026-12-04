import { UserId, ValidationDomainError } from '../../../../../shared/core/domain';
import { Score } from './Score';

export interface LeaderboardEntryProps {
  readonly rank: number;
  readonly userId: UserId;
  readonly username: string;
  readonly score: Score;
  readonly achievedAt: Date;
}

/**
 * Immutable ranked leaderboard row derived from synchronized progress (`UC-017`, `BR-G4`).
 */
export class LeaderboardEntry {
  public readonly rank: number;
  public readonly userId: UserId;
  public readonly username: string;
  public readonly score: Score;
  public readonly achievedAt: Date;

  private constructor(props: LeaderboardEntryProps) {
    if (!Number.isInteger(props.rank) || props.rank < 1) {
      throw new ValidationDomainError('LeaderboardEntry rank must be an integer >= 1.');
    }
    const trimmedUsername = props.username.trim();
    if (trimmedUsername.length === 0) {
      throw new ValidationDomainError('LeaderboardEntry username must not be empty.');
    }
    if (props.score.value <= 0) {
      throw new ValidationDomainError('LeaderboardEntry score must be greater than 0.');
    }
    if (Number.isNaN(props.achievedAt.getTime())) {
      throw new ValidationDomainError('LeaderboardEntry achievedAt must be a valid Date.');
    }

    this.rank = props.rank;
    this.userId = props.userId;
    this.username = trimmedUsername;
    this.score = props.score;
    this.achievedAt = new Date(props.achievedAt.getTime());
    Object.freeze(this);
  }

  public static create(props: LeaderboardEntryProps): LeaderboardEntry {
    return new LeaderboardEntry(props);
  }
}
