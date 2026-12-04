import {
  LevelNumber,
  LevelRecord,
  PlayerProgress,
  Score,
  Stars,
} from '../../../src/modules/progress/core/domain';
import { ActiveGameIdLiteral, GameId, UserId } from '../../../src/shared/core/domain';

export interface LevelRecordSeed {
  readonly levelNumber: number;
  readonly stars: number;
  readonly bestScore: number;
  readonly fewestMoves?: number | null;
  readonly shortestTimeMs?: number | null;
  readonly achievedAt?: Date | null;
}

export interface ProgressMotherOverrides {
  readonly userId?: string;
  readonly gameId?: ActiveGameIdLiteral;
  readonly bestScore?: number;
  readonly achievedAt?: Date | null;
  readonly updatedAt?: Date | null;
  readonly levelRecords?: readonly LevelRecordSeed[];
}

/**
 * Level-3 Object Mother for the `PlayerProgress` Aggregate Root (`ADR-0007`).
 */
export class ProgressMother {
  public static readonly DEFAULT_USER_ID = '00000000-0000-4000-8000-000000000001';
  public static readonly DEFAULT_TIME = new Date('2026-11-29T12:00:00.000Z');

  public static zero(
    userId = ProgressMother.DEFAULT_USER_ID,
    gameId: ActiveGameIdLiteral = 'hexa_lines',
  ): PlayerProgress {
    return PlayerProgress.zero(UserId.of(userId), GameId.of(gameId));
  }

  public static endless(overrides: ProgressMotherOverrides = {}): PlayerProgress {
    const gameId = GameId.of(overrides.gameId ?? 'hexa_lines');
    const bestScore = overrides.bestScore ?? 1200;
    return PlayerProgress.rehydrate({
      userId: UserId.of(overrides.userId ?? ProgressMother.DEFAULT_USER_ID),
      gameId,
      bestScore: Score.of(bestScore),
      achievedAt:
        overrides.achievedAt !== undefined
          ? overrides.achievedAt
          : bestScore > 0
            ? ProgressMother.DEFAULT_TIME
            : null,
      updatedAt:
        overrides.updatedAt !== undefined ? overrides.updatedAt : ProgressMother.DEFAULT_TIME,
      levelRecords: [],
    });
  }

  public static hexaFit(overrides: ProgressMotherOverrides = {}): PlayerProgress {
    const seeds = overrides.levelRecords ?? [
      {
        levelNumber: 1,
        stars: 3,
        bestScore: 400,
        fewestMoves: 8,
        shortestTimeMs: 12000,
        achievedAt: ProgressMother.DEFAULT_TIME,
      },
    ];

    const records = seeds.map((seed) =>
      LevelRecord.rehydrate({
        levelNumber: LevelNumber.of(seed.levelNumber),
        stars: Stars.of(seed.stars),
        bestScore: Score.of(seed.bestScore),
        fewestMoves: seed.fewestMoves ?? null,
        shortestTimeMs: seed.shortestTimeMs ?? null,
        achievedAt:
          seed.achievedAt !== undefined
            ? seed.achievedAt
            : seed.bestScore > 0
              ? ProgressMother.DEFAULT_TIME
              : null,
      }),
    );

    const derivedTotal = records.reduce((sum, r) => sum + r.bestScore.value, 0);
    const bestScore = overrides.bestScore ?? derivedTotal;

    return PlayerProgress.rehydrate({
      userId: UserId.of(overrides.userId ?? ProgressMother.DEFAULT_USER_ID),
      gameId: GameId.of(overrides.gameId ?? 'hexa_fit'),
      bestScore: Score.of(bestScore),
      achievedAt:
        overrides.achievedAt !== undefined
          ? overrides.achievedAt
          : bestScore > 0
            ? ProgressMother.DEFAULT_TIME
            : null,
      updatedAt:
        overrides.updatedAt !== undefined ? overrides.updatedAt : ProgressMother.DEFAULT_TIME,
      levelRecords: records,
    });
  }
}
