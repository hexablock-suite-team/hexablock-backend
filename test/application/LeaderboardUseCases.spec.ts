import {
  UnsupportedGameIdError,
  UnsupportedVariantOperationError,
  ValidationDomainError,
} from '../../src/shared/core/domain';
import { LeaderboardTestingApi } from '../_support/api/LeaderboardTestingApi';

describe('Leaderboard Query Use Case (Seam 1 — UC-017)', () => {
  const ANA_ID = '00000000-0000-4000-8000-000000000001';
  const LUIS_ID = '00000000-0000-4000-8000-000000000002';
  const CARLOS_ID = '00000000-0000-4000-8000-000000000003';
  const GUEST_ID = '00000000-0000-4000-8000-000000000099';

  it('should_order_endless_leaderboard_with_deterministic_tie_breaking_when_scores_match', async () => {
    // Given: AC-017-1
    const api = new LeaderboardTestingApi()
      .givenUser({ id: ANA_ID, username: 'ana', email: 'ana@example.com' })
      .givenUser({ id: LUIS_ID, username: 'luis', email: 'luis@example.com' })
      .givenUser({ id: CARLOS_ID, username: 'carlos', email: 'carlos@example.com' })
      .givenEndlessProgress({
        userId: ANA_ID,
        gameId: 'hexa_lines',
        bestScore: 1000,
        achievedAt: new Date('2026-12-01T10:00:00.000Z'),
      })
      .givenEndlessProgress({
        userId: LUIS_ID,
        gameId: 'hexa_lines',
        bestScore: 1000,
        achievedAt: new Date('2026-12-01T12:00:00.000Z'),
      })
      .givenEndlessProgress({
        userId: CARLOS_ID,
        gameId: 'hexa_lines',
        bestScore: 1500,
        achievedAt: new Date('2026-12-01T14:00:00.000Z'),
      });

    // When
    await api.whenQueryingLeaderboard({
      callerUserId: LUIS_ID,
      gameId: 'hexa_lines',
    });

    // Then
    api
      .thenShouldReturnMetadata({ gameId: 'hexa_lines', levelNumber: null, totalEntries: 3 })
      .thenEntriesShouldBe([
        { rank: 1, username: 'carlos', score: 1500 },
        { rank: 2, username: 'ana', score: 1000 },
        { rank: 3, username: 'luis', score: 1000 },
      ])
      .thenCurrentPlayerShouldBe({ rank: 3, username: 'luis', score: 1000 });
  });

  it('should_return_empty_entries_and_null_current_player_when_no_non_zero_scores_exist', async () => {
    // Given: UC-017 A1
    const api = new LeaderboardTestingApi()
      .givenUser({ id: ANA_ID, username: 'ana', email: 'ana@example.com' })
      .givenEndlessProgress({
        userId: ANA_ID,
        gameId: 'hexa_merge',
        bestScore: 0,
        achievedAt: null,
      });

    // When
    await api.whenQueryingLeaderboard({
      callerUserId: ANA_ID,
      gameId: 'hexa_merge',
    });

    // Then
    api
      .thenShouldReturnMetadata({ gameId: 'hexa_merge', levelNumber: null, totalEntries: 0 })
      .thenEntriesShouldBe([])
      .thenCurrentPlayerShouldBe(null);
  });

  it('should_support_per_level_and_aggregate_rankings_when_querying_hexa_fit', async () => {
    // Given: AC-017-2
    const api = new LeaderboardTestingApi()
      .givenUser({ id: ANA_ID, username: 'ana', email: 'ana@example.com' })
      .givenUser({ id: LUIS_ID, username: 'luis', email: 'luis@example.com' })
      .givenHexaFitProgress({
        userId: ANA_ID,
        levelRecords: [
          {
            levelNumber: 1,
            stars: 3,
            bestScore: 500,
            achievedAt: new Date('2026-12-01T10:00:00Z'),
          },
          {
            levelNumber: 2,
            stars: 2,
            bestScore: 200,
            achievedAt: new Date('2026-12-01T11:00:00Z'),
          },
        ],
      })
      .givenHexaFitProgress({
        userId: LUIS_ID,
        levelRecords: [
          {
            levelNumber: 2,
            stars: 3,
            bestScore: 450,
            achievedAt: new Date('2026-12-01T12:00:00Z'),
          },
        ],
      });

    // When: per-level 2
    await api.whenQueryingLeaderboard({
      callerUserId: ANA_ID,
      gameId: 'hexa_fit',
      levelNumber: 2,
    });

    // Then
    api
      .thenShouldReturnMetadata({ gameId: 'hexa_fit', levelNumber: 2, totalEntries: 2 })
      .thenEntriesShouldBe([
        { rank: 1, username: 'luis', score: 450 },
        { rank: 2, username: 'ana', score: 200 },
      ])
      .thenCurrentPlayerShouldBe({ rank: 2, username: 'ana', score: 200 });

    // When: aggregate (levelNumber omitted) -> ana total 700, luis total 450
    await api.whenQueryingLeaderboard({
      callerUserId: LUIS_ID,
      gameId: 'hexa_fit',
    });

    // Then
    api
      .thenShouldReturnMetadata({ gameId: 'hexa_fit', levelNumber: null, totalEntries: 2 })
      .thenEntriesShouldBe([
        { rank: 1, username: 'ana', score: 700 },
        { rank: 2, username: 'luis', score: 450 },
      ])
      .thenCurrentPlayerShouldBe({ rank: 2, username: 'luis', score: 450 });
  });

  it('should_paginate_entries_and_preserve_out_of_page_current_player_when_offset_and_limit_are_used', async () => {
    // Given
    const api = new LeaderboardTestingApi()
      .givenUser({ id: CARLOS_ID, username: 'carlos', email: 'carlos@example.com' })
      .givenUser({ id: ANA_ID, username: 'ana', email: 'ana@example.com' })
      .givenUser({ id: LUIS_ID, username: 'luis', email: 'luis@example.com' })
      .givenEndlessProgress({ userId: CARLOS_ID, gameId: 'hexa_lines', bestScore: 3000 })
      .givenEndlessProgress({ userId: ANA_ID, gameId: 'hexa_lines', bestScore: 2000 })
      .givenEndlessProgress({ userId: LUIS_ID, gameId: 'hexa_lines', bestScore: 1000 });

    // When: caller is LUIS (rank 3), requesting page of top 2
    await api.whenQueryingLeaderboard({
      callerUserId: LUIS_ID,
      gameId: 'hexa_lines',
      limit: 2,
      offset: 0,
    });

    // Then
    api
      .thenShouldReturnMetadata({ gameId: 'hexa_lines', levelNumber: null, totalEntries: 3 })
      .thenEntriesShouldBe([
        { rank: 1, username: 'carlos', score: 3000 },
        { rank: 2, username: 'ana', score: 2000 },
      ])
      .thenCurrentPlayerShouldBe({ rank: 3, username: 'luis', score: 1000 });
  });

  it('should_return_rankings_with_null_current_player_when_queried_by_guest', async () => {
    // Given: UC-017 guest access (no authenticated callerUserId)
    const api = new LeaderboardTestingApi()
      .givenUser({ id: ANA_ID, username: 'ana', email: 'ana@example.com' })
      .givenUser({ id: CARLOS_ID, username: 'carlos', email: 'carlos@example.com' })
      .givenEndlessProgress({
        userId: ANA_ID,
        gameId: 'hexa_lines',
        bestScore: 1000,
        achievedAt: new Date('2026-12-01T10:00:00.000Z'),
      })
      .givenEndlessProgress({
        userId: CARLOS_ID,
        gameId: 'hexa_lines',
        bestScore: 1500,
        achievedAt: new Date('2026-12-01T14:00:00.000Z'),
      });

    // When
    await api.whenQueryingLeaderboard({
      callerUserId: null,
      gameId: 'hexa_lines',
    });

    // Then
    api
      .thenShouldReturnMetadata({ gameId: 'hexa_lines', levelNumber: null, totalEntries: 2 })
      .thenEntriesShouldBe([
        { rank: 1, username: 'carlos', score: 1500 },
        { rank: 2, username: 'ana', score: 1000 },
      ])
      .thenCurrentPlayerShouldBe(null);
  });

  it('should_reject_level_number_on_endless_variant_when_querying_leaderboard', async () => {
    // Given
    const api = new LeaderboardTestingApi();

    // When
    await api.whenQueryingLeaderboard({
      callerUserId: GUEST_ID,
      gameId: 'hexa_lines',
      levelNumber: 1,
    });

    // Then
    api.thenShouldFailWith(UnsupportedVariantOperationError, 'UNSUPPORTED_VARIANT_OPERATION');
  });

  it('should_reject_invalid_game_id_and_invalid_pagination_bounds_when_querying_leaderboard', async () => {
    // Given
    const api = new LeaderboardTestingApi();

    // When: unknown gameId
    await api.whenQueryingLeaderboard({
      callerUserId: GUEST_ID,
      gameId: 'hexa_sort',
    });

    // Then
    api.thenShouldFailWith(UnsupportedGameIdError, 'UNSUPPORTED_GAME_ID');

    // When: limit > 100
    await api.whenQueryingLeaderboard({
      callerUserId: GUEST_ID,
      gameId: 'hexa_lines',
      limit: 101,
    });

    // Then
    api.thenShouldFailWith(ValidationDomainError, 'VALIDATION_ERROR');

    // When: offset < 0
    await api.whenQueryingLeaderboard({
      callerUserId: GUEST_ID,
      gameId: 'hexa_lines',
      offset: -1,
    });

    // Then
    api.thenShouldFailWith(ValidationDomainError, 'VALIDATION_ERROR');
  });
});
