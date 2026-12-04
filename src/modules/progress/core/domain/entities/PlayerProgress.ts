import {
  GameId,
  GameVariantDescriptor,
  UnsupportedVariantOperationError,
  UserId,
  ValidationDomainError,
} from '../../../../../shared/core/domain';
import { Score } from '../value-objects/Score';
import { LevelRecord } from './LevelRecord';

export interface PlayerProgressProps {
  readonly userId: UserId;
  readonly gameId: GameId;
  readonly bestScore: Score;
  readonly achievedAt: Date | null;
  readonly updatedAt: Date | null;
  readonly levelRecords: readonly LevelRecord[];
}

export interface IncomingProgressSync {
  readonly bestScore?: Score;
  readonly levelRecords?: readonly LevelRecord[];
}

/**
 * Monotonic `PlayerProgress` Aggregate Root (`BR-G3`, `BR-G5`, `UC-016`).
 * Variant rules (`ENDLESS` vs `LEVEL_BASED`) are resolved polymorphically via `GameVariantDescriptor`.
 */
export class PlayerProgress {
  public readonly userId: UserId;
  public readonly gameId: GameId;
  public readonly bestScore: Score;
  public readonly achievedAt: Date | null;
  public readonly updatedAt: Date | null;
  public readonly levelRecords: readonly LevelRecord[];

  private constructor(props: PlayerProgressProps) {
    this.userId = props.userId;
    this.gameId = props.gameId;
    this.bestScore = props.bestScore;
    this.achievedAt = props.achievedAt ? new Date(props.achievedAt.getTime()) : null;
    this.updatedAt = props.updatedAt ? new Date(props.updatedAt.getTime()) : null;
    this.levelRecords = Object.freeze(
      [...props.levelRecords].sort((a, b) => a.levelNumber.value - b.levelNumber.value),
    );
    Object.freeze(this);
  }

  public static zero(userId: UserId, gameId: GameId): PlayerProgress {
    return new PlayerProgress({
      userId,
      gameId,
      bestScore: Score.zero(),
      achievedAt: null,
      updatedAt: null,
      levelRecords: [],
    });
  }

  public static rehydrate(props: PlayerProgressProps): PlayerProgress {
    return new PlayerProgress(props);
  }

  public merge(
    incoming: IncomingProgressSync,
    descriptor: GameVariantDescriptor,
    now: Date,
  ): PlayerProgress {
    if (!descriptor.supportsLevels) {
      return this.mergeEndless(incoming, now);
    }
    return this.mergeLevelBased(incoming, now);
  }

  private mergeEndless(incoming: IncomingProgressSync, now: Date): PlayerProgress {
    if (incoming.levelRecords && incoming.levelRecords.length > 0) {
      throw new UnsupportedVariantOperationError(
        `Variant '${this.gameId.value}' is endless and does not accept levelRecords.`,
      );
    }
    if (!incoming.bestScore) {
      throw new ValidationDomainError(
        `bestScore is required when synchronizing endless variant '${this.gameId.value}'.`,
      );
    }

    const scoreImproved = incoming.bestScore.isGreaterThan(this.bestScore);
    return new PlayerProgress({
      userId: this.userId,
      gameId: this.gameId,
      bestScore: scoreImproved ? incoming.bestScore : this.bestScore,
      achievedAt: scoreImproved ? now : this.achievedAt,
      updatedAt: now,
      levelRecords: [],
    });
  }

  private mergeLevelBased(incoming: IncomingProgressSync, now: Date): PlayerProgress {
    const mergedByLevel = new Map<number, LevelRecord>();
    for (const existing of this.levelRecords) {
      mergedByLevel.set(existing.levelNumber.value, existing);
    }

    for (const record of incoming.levelRecords ?? []) {
      const key = record.levelNumber.value;
      const existing = mergedByLevel.get(key);
      mergedByLevel.set(
        key,
        existing ? existing.merge(record, now) : record.initializeFromIncoming(now),
      );
    }

    const nextRecords = Array.from(mergedByLevel.values());
    const derivedTotal = nextRecords.reduce((sum, r) => sum + r.bestScore.value, 0);
    const nextBestScore = Score.of(derivedTotal);
    const scoreImproved = nextBestScore.isGreaterThan(this.bestScore);

    return new PlayerProgress({
      userId: this.userId,
      gameId: this.gameId,
      bestScore: nextBestScore,
      achievedAt: scoreImproved ? now : this.achievedAt,
      updatedAt: now,
      levelRecords: nextRecords,
    });
  }
}
