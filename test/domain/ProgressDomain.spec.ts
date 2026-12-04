import {
  LevelNumber,
  LevelRecord,
  ProgressFactory,
  Score,
  Stars,
} from '../../src/modules/progress/core/domain';
import {
  GameId,
  GameVariantRegistry,
  UnsupportedVariantOperationError,
  UserId,
  ValidationDomainError,
} from '../../src/shared/core/domain';
import { ProgressMother } from '../_support/mothers/ProgressMother';

describe('Progress Domain Invariants & Monotonic Merge (BR-G3, UC-016)', () => {
  const registry = GameVariantRegistry.createDefault();
  const t1 = new Date('2026-11-29T12:00:00.000Z');
  const t2 = new Date('2026-11-29T13:00:00.000Z');

  describe('Value Objects (Score, Stars, LevelNumber)', () => {
    it('should_reject_negative_or_non_integer_score_when_creating_score', () => {
      // Given
      const invalidValues = [-1, 1.5, Number.NaN];

      // When
      const attempts = invalidValues.map((value) => () => Score.of(value));

      // Then
      for (const attempt of attempts) {
        expect(attempt).toThrow(ValidationDomainError);
      }
    });

    it('should_reject_stars_outside_1_to_3_when_creating_stars', () => {
      // Given
      const invalidValues = [0, 4, 2.5, -1];

      // When
      const attempts = invalidValues.map((value) => () => Stars.of(value));

      // Then
      for (const attempt of attempts) {
        expect(attempt).toThrow(ValidationDomainError);
      }
    });

    it('should_reject_level_number_below_1_when_creating_level_number', () => {
      // Given
      const invalidValues = [0, -3, 1.2];

      // When
      const attempts = invalidValues.map((value) => () => LevelNumber.of(value));

      // Then
      for (const attempt of attempts) {
        expect(attempt).toThrow(ValidationDomainError);
      }
    });
  });

  describe('Zero-State Snapshots (ProgressFactory)', () => {
    it('should_create_zero_snapshots_for_all_registered_variants_when_unsynced', () => {
      // Given
      const userId = UserId.of(ProgressMother.DEFAULT_USER_ID);

      // When
      const snapshots = ProgressFactory.createAllZeroSnapshots(userId, registry);

      // Then
      expect(snapshots).toHaveLength(3);
      expect(snapshots.map((s) => s.gameId.value)).toEqual([
        'hexa_lines',
        'hexa_fit',
        'hexa_merge',
      ]);
      for (const snapshot of snapshots) {
        expect(snapshot.bestScore.value).toBe(0);
        expect(snapshot.achievedAt).toBeNull();
        expect(snapshot.updatedAt).toBeNull();
        expect(snapshot.levelRecords).toEqual([]);
      }
    });
  });

  describe('ENDLESS Variants (hexa_lines, hexa_merge)', () => {
    it('should_stamp_achieved_at_when_endless_best_score_strictly_increases', () => {
      // Given
      const initial = ProgressMother.zero(ProgressMother.DEFAULT_USER_ID, 'hexa_lines');
      const descriptor = registry.getDescriptor(GameId.HEXA_LINES);

      // When
      const synced = initial.merge({ bestScore: Score.of(500) }, descriptor, t1);
      const improved = synced.merge({ bestScore: Score.of(900) }, descriptor, t2);

      // Then
      expect(synced.bestScore.value).toBe(500);
      expect(synced.achievedAt?.toISOString()).toBe(t1.toISOString());
      expect(improved.bestScore.value).toBe(900);
      expect(improved.achievedAt?.toISOString()).toBe(t2.toISOString());
      expect(improved.updatedAt?.toISOString()).toBe(t2.toISOString());
    });

    it('should_keep_higher_score_and_original_achieved_at_when_incoming_score_is_lower_or_equal', () => {
      // Given
      const existing = ProgressMother.endless({
        gameId: 'hexa_merge',
        bestScore: 1500,
        achievedAt: t1,
        updatedAt: t1,
      });
      const descriptor = registry.getDescriptor(GameId.HEXA_MERGE);

      // When
      const afterLower = existing.merge({ bestScore: Score.of(800) }, descriptor, t2);
      const afterEqual = afterLower.merge({ bestScore: Score.of(1500) }, descriptor, t2);

      // Then
      expect(afterLower.bestScore.value).toBe(1500);
      expect(afterLower.achievedAt?.toISOString()).toBe(t1.toISOString());
      expect(afterEqual.bestScore.value).toBe(1500);
      expect(afterEqual.achievedAt?.toISOString()).toBe(t1.toISOString());
    });

    it('should_keep_achieved_at_null_when_endless_initial_sync_is_zero', () => {
      // Given
      const initial = ProgressMother.zero(ProgressMother.DEFAULT_USER_ID, 'hexa_lines');
      const descriptor = registry.getDescriptor(GameId.HEXA_LINES);

      // When
      const synced = initial.merge({ bestScore: Score.of(0) }, descriptor, t1);

      // Then
      expect(synced.bestScore.value).toBe(0);
      expect(synced.achievedAt).toBeNull();
    });

    it('should_reject_non_empty_level_records_when_merging_endless_variant', () => {
      // Given
      const existing = ProgressMother.zero(ProgressMother.DEFAULT_USER_ID, 'hexa_lines');
      const descriptor = registry.getDescriptor(GameId.HEXA_LINES);
      const record = LevelRecord.incoming({
        levelNumber: LevelNumber.of(1),
        stars: Stars.of(3),
        bestScore: Score.of(200),
        fewestMoves: 5,
        shortestTimeMs: 4000,
      });

      // When
      const mergeWithRecords = () =>
        existing.merge({ bestScore: Score.of(200), levelRecords: [record] }, descriptor, t1);

      // Then
      expect(mergeWithRecords).toThrow(UnsupportedVariantOperationError);
    });

    it('should_reject_missing_best_score_when_merging_endless_variant', () => {
      // Given
      const existing = ProgressMother.zero(ProgressMother.DEFAULT_USER_ID, 'hexa_merge');
      const descriptor = registry.getDescriptor(GameId.HEXA_MERGE);

      // When
      const mergeWithoutScore = () => existing.merge({}, descriptor, t1);

      // Then
      expect(mergeWithoutScore).toThrow(ValidationDomainError);
    });
  });

  describe('LEVEL_BASED Variant (hexa_fit)', () => {
    it('should_merge_level_records_monotonically_and_derive_root_best_score_when_syncing_hexa_fit', () => {
      // Given: cloud has level 1 (3 stars, 400, 10 moves, 15000ms)
      const cloud = ProgressMother.hexaFit({
        levelRecords: [
          {
            levelNumber: 1,
            stars: 3,
            bestScore: 400,
            fewestMoves: 10,
            shortestTimeMs: 15000,
            achievedAt: t1,
          },
        ],
        achievedAt: t1,
        updatedAt: t1,
      });
      const descriptor = registry.getDescriptor(GameId.HEXA_FIT);

      // When: device sends level 1 (1 star, 250, 7 moves, 18000ms) and new level 2 (2 stars, 350, 12 moves, 9000ms)
      const merged = cloud.merge(
        {
          levelRecords: [
            LevelRecord.incoming({
              levelNumber: LevelNumber.of(1),
              stars: Stars.of(1),
              bestScore: Score.of(250),
              fewestMoves: 7,
              shortestTimeMs: 18000,
            }),
            LevelRecord.incoming({
              levelNumber: LevelNumber.of(2),
              stars: Stars.of(2),
              bestScore: Score.of(350),
              fewestMoves: 12,
              shortestTimeMs: 9000,
            }),
          ],
        },
        descriptor,
        t2,
      );

      // Then
      expect(merged.bestScore.value).toBe(750); // 400 + 350
      expect(merged.achievedAt?.toISOString()).toBe(t2.toISOString());
      expect(merged.levelRecords).toHaveLength(2);

      const level1 = merged.levelRecords[0];
      expect(level1.levelNumber.value).toBe(1);
      expect(level1.stars.value).toBe(3);
      expect(level1.bestScore.value).toBe(400);
      expect(level1.fewestMoves).toBe(7); // min non-null
      expect(level1.shortestTimeMs).toBe(15000); // min non-null
      expect(level1.achievedAt?.toISOString()).toBe(t1.toISOString()); // unchanged since level1 bestScore didn't increase

      const level2 = merged.levelRecords[1];
      expect(level2.levelNumber.value).toBe(2);
      expect(level2.stars.value).toBe(2);
      expect(level2.bestScore.value).toBe(350);
      expect(level2.achievedAt?.toISOString()).toBe(t2.toISOString());
    });

    it('should_keep_achieved_at_unchanged_when_hexa_fit_only_improves_moves_without_score_increase', () => {
      // Given
      const existing = ProgressMother.hexaFit({
        levelRecords: [
          {
            levelNumber: 1,
            stars: 2,
            bestScore: 400,
            fewestMoves: 10,
            shortestTimeMs: null,
            achievedAt: t1,
          },
        ],
        achievedAt: t1,
        updatedAt: t1,
      });
      const descriptor = registry.getDescriptor(GameId.HEXA_FIT);

      // When
      const merged = existing.merge(
        {
          levelRecords: [
            LevelRecord.incoming({
              levelNumber: LevelNumber.of(1),
              stars: Stars.of(3),
              bestScore: Score.of(400),
              fewestMoves: 6,
              shortestTimeMs: 11000,
            }),
          ],
        },
        descriptor,
        t2,
      );

      // Then
      expect(merged.bestScore.value).toBe(400);
      expect(merged.achievedAt?.toISOString()).toBe(t1.toISOString());
      expect(merged.levelRecords[0].stars.value).toBe(3);
      expect(merged.levelRecords[0].fewestMoves).toBe(6);
      expect(merged.levelRecords[0].shortestTimeMs).toBe(11000);
      expect(merged.levelRecords[0].achievedAt?.toISOString()).toBe(t1.toISOString());
    });
  });
});
