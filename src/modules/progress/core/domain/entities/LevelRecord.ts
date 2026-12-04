import { ValidationDomainError } from '../../../../../shared/core/domain';
import { LevelNumber } from '../value-objects/LevelNumber';
import { Score } from '../value-objects/Score';
import { Stars } from '../value-objects/Stars';

export interface IncomingLevelRecordProps {
  readonly levelNumber: LevelNumber;
  readonly stars: Stars;
  readonly bestScore: Score;
  readonly fewestMoves: number | null;
  readonly shortestTimeMs: number | null;
}

export interface LevelRecordProps extends IncomingLevelRecordProps {
  readonly achievedAt: Date | null;
}

function validateOptionalMetric(value: number | null, min: number, label: string): number | null {
  if (value === null) {
    return null;
  }
  if (!Number.isInteger(value) || value < min) {
    throw new ValidationDomainError(`${label} must be an integer >= ${min} when provided.`);
  }
  return value;
}

function minNonNull(current: number | null, incoming: number | null): number | null {
  if (current === null) {
    return incoming;
  }
  if (incoming === null) {
    return current;
  }
  return Math.min(current, incoming);
}

/**
 * Immutable per-level record owned by `PlayerProgress` (`BR-G3`).
 */
export class LevelRecord {
  public readonly levelNumber: LevelNumber;
  public readonly stars: Stars;
  public readonly bestScore: Score;
  public readonly fewestMoves: number | null;
  public readonly shortestTimeMs: number | null;
  public readonly achievedAt: Date | null;

  private constructor(props: LevelRecordProps) {
    this.levelNumber = props.levelNumber;
    this.stars = props.stars;
    this.bestScore = props.bestScore;
    this.fewestMoves = validateOptionalMetric(props.fewestMoves, 1, 'fewestMoves');
    this.shortestTimeMs = validateOptionalMetric(props.shortestTimeMs, 0, 'shortestTimeMs');
    this.achievedAt = props.achievedAt ? new Date(props.achievedAt.getTime()) : null;
    Object.freeze(this);
  }

  public static incoming(props: IncomingLevelRecordProps): LevelRecord {
    return new LevelRecord({ ...props, achievedAt: null });
  }

  public static rehydrate(props: LevelRecordProps): LevelRecord {
    return new LevelRecord(props);
  }

  public initializeFromIncoming(now: Date): LevelRecord {
    return new LevelRecord({
      levelNumber: this.levelNumber,
      stars: this.stars,
      bestScore: this.bestScore,
      fewestMoves: this.fewestMoves,
      shortestTimeMs: this.shortestTimeMs,
      achievedAt: this.bestScore.value > 0 ? now : null,
    });
  }

  public merge(incoming: LevelRecord, now: Date): LevelRecord {
    const scoreImproved = incoming.bestScore.isGreaterThan(this.bestScore);
    return new LevelRecord({
      levelNumber: this.levelNumber,
      stars: this.stars.max(incoming.stars),
      bestScore: scoreImproved ? incoming.bestScore : this.bestScore,
      fewestMoves: minNonNull(this.fewestMoves, incoming.fewestMoves),
      shortestTimeMs: minNonNull(this.shortestTimeMs, incoming.shortestTimeMs),
      achievedAt: scoreImproved ? now : this.achievedAt,
    });
  }
}
