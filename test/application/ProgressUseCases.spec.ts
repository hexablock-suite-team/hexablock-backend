import {
  UnsupportedGameIdError,
  UnsupportedVariantOperationError,
  ValidationDomainError,
} from '../../src/shared/core/domain';
import { ProgressTestingApi } from '../_support/api/ProgressTestingApi';
import { ProgressMother } from '../_support/mothers/ProgressMother';

describe('Progress Driving Ports (ISyncProgressUseCase, IGetPlayerProgressUseCase)', () => {
  const userId = ProgressMother.DEFAULT_USER_ID;

  it('should_sync_endless_progress_monotonically_and_stamp_achieved_at_only_on_increase_when_valid', async () => {
    // Given
    const api = new ProgressTestingApi([
      '2026-11-29T12:00:00.000Z',
      '2026-11-29T13:00:00.000Z',
      '2026-11-29T14:00:00.000Z',
    ]);

    // When: initial sync with 500, then lower sync with 300, then higher sync with 900
    await api.whenSyncing({ userId, gameId: 'hexa_lines', bestScore: 500 });
    api.thenSyncedProgressShouldHave({
      gameId: 'hexa_lines',
      bestScore: 500,
      achievedAt: '2026-11-29T12:00:00.000Z',
      levelCount: 0,
    });

    await api.whenSyncing({ userId, gameId: 'hexa_lines', bestScore: 300 });
    api.thenSyncedProgressShouldHave({
      gameId: 'hexa_lines',
      bestScore: 500,
      achievedAt: '2026-11-29T12:00:00.000Z',
    });

    await api.whenSyncing({ userId, gameId: 'hexa_lines', bestScore: 900 });

    // Then
    api.thenSyncedProgressShouldHave({
      gameId: 'hexa_lines',
      bestScore: 900,
      achievedAt: '2026-11-29T14:00:00.000Z',
    });
  });

  it('should_reject_non_empty_level_records_when_syncing_endless_variant', async () => {
    // Given
    const api = new ProgressTestingApi();

    // When
    await api.whenSyncing({
      userId,
      gameId: 'hexa_merge',
      bestScore: 400,
      levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 400 }],
    });

    // Then
    api.thenShouldFailWith(UnsupportedVariantOperationError, 'UNSUPPORTED_VARIANT_OPERATION');
  });

  it('should_reject_missing_best_score_when_syncing_endless_variant', async () => {
    // Given
    const api = new ProgressTestingApi();

    // When
    await api.whenSyncing({ userId, gameId: 'hexa_lines' });

    // Then
    api.thenShouldFailWith(ValidationDomainError, 'VALIDATION_ERROR');
  });

  it('should_merge_hexa_fit_level_records_and_derive_root_best_score_when_syncing', async () => {
    // Given
    const api = new ProgressTestingApi(['2026-11-29T13:00:00.000Z']);
    api.givenHexaFitProgress({
      userId,
      levelRecords: [
        {
          levelNumber: 1,
          stars: 3,
          bestScore: 400,
          fewestMoves: 10,
          shortestTimeMs: 15000,
          achievedAt: new Date('2026-11-29T12:00:00.000Z'),
        },
      ],
      achievedAt: new Date('2026-11-29T12:00:00.000Z'),
    });

    // When
    await api.whenSyncing({
      userId,
      gameId: 'hexa_fit',
      levelRecords: [
        {
          levelNumber: 1,
          stars: 1,
          bestScore: 200,
          fewestMoves: 7,
          shortestTimeMs: 18000,
        },
        {
          levelNumber: 2,
          stars: 2,
          bestScore: 350,
          fewestMoves: 12,
          shortestTimeMs: 9000,
        },
      ],
    });

    // Then
    api
      .thenSyncedProgressShouldHave({
        gameId: 'hexa_fit',
        bestScore: 750,
        achievedAt: '2026-11-29T13:00:00.000Z',
        levelCount: 2,
      })
      .thenSyncedLevelRecordShouldHave(1, {
        stars: 3,
        bestScore: 400,
        fewestMoves: 7,
        shortestTimeMs: 15000,
        achievedAt: '2026-11-29T12:00:00.000Z',
      })
      .thenSyncedLevelRecordShouldHave(2, {
        stars: 2,
        bestScore: 350,
        fewestMoves: 12,
        shortestTimeMs: 9000,
        achievedAt: '2026-11-29T13:00:00.000Z',
      });
  });

  it('should_reject_unknown_game_id_when_syncing_or_hydrating', async () => {
    // Given
    const api = new ProgressTestingApi();

    // When
    await api.whenSyncing({ userId, gameId: 'hexa_sort', bestScore: 100 });

    // Then
    api.thenShouldFailWith(UnsupportedGameIdError, 'UNSUPPORTED_GAME_ID');
  });

  it('should_return_zero_state_snapshots_for_unsynced_variants_when_hydrating_all', async () => {
    // Given
    const api = new ProgressTestingApi();
    api.givenEndlessProgress({
      userId,
      gameId: 'hexa_lines',
      bestScore: 1200,
      achievedAt: new Date('2026-11-29T12:00:00.000Z'),
    });

    // When
    await api.whenHydrating(userId);

    // Then
    api
      .thenHydratedItemsShouldHaveVariants(['hexa_lines', 'hexa_fit', 'hexa_merge'])
      .thenHydratedVariantShouldMatch('hexa_lines', {
        bestScore: 1200,
        achievedAt: '2026-11-29T12:00:00.000Z',
        levelCount: 0,
      })
      .thenHydratedVariantShouldMatch('hexa_fit', {
        bestScore: 0,
        achievedAt: null,
        levelCount: 0,
      })
      .thenHydratedVariantShouldMatch('hexa_merge', {
        bestScore: 0,
        achievedAt: null,
        levelCount: 0,
      });
  });

  it('should_return_single_variant_snapshot_when_hydrating_with_game_id_filter', async () => {
    // Given
    const api = new ProgressTestingApi();

    // When
    await api.whenHydrating(userId, 'hexa_fit');

    // Then
    api
      .thenHydratedItemsShouldHaveVariants(['hexa_fit'])
      .thenHydratedVariantShouldMatch('hexa_fit', {
        bestScore: 0,
        achievedAt: null,
        levelCount: 0,
      });
  });

  it('should_reject_unknown_game_id_when_hydrating_with_invalid_filter', async () => {
    // Given
    const api = new ProgressTestingApi();

    // When
    await api.whenHydrating(userId, 'unknown_game');

    // Then
    api.thenShouldFailWith(UnsupportedGameIdError, 'UNSUPPORTED_GAME_ID');
  });
});
