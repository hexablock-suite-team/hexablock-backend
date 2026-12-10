import {
  UnsupportedVariantOperationError,
  ValidationDomainError,
} from '../../src/shared/core/domain';
import { VariantExtensibilityTestingApi } from '../_support/api/VariantExtensibilityTestingApi';

describe('OCP 4th-Variant Extensibility Proof (RNF-01, P0-4, P1-4, P2-3)', () => {
  let api: VariantExtensibilityTestingApi;

  beforeEach(() => {
    api = new VariantExtensibilityTestingApi();
  });

  it('should_support_fake_sort_levels_progress_and_leaderboard_when_fourth_variant_parser_is_registered', async () => {
    // Given
    api
      .givenFakeSortVariant()
      .givenPlayer('00000000-0000-4000-8000-000000000001', 'alice', 'alice@example.com')
      .givenPlayer('00000000-0000-4000-8000-000000000002', 'bob', 'bob@example.com');

    // When
    await api.whenPublishingLevel(1, { tubeCount: 5, colorCount: 4 });
    await api.whenUpdatingLevel(1, 'HARD', { tubeCount: 6, colorCount: 5 });
    await api.whenListingLevels();
    await api.whenSyncingProgress({
      userId: '00000000-0000-4000-8000-000000000001',
      levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 800, fewestMoves: 12 }],
    });
    await api.whenSyncingProgress({
      userId: '00000000-0000-4000-8000-000000000002',
      levelRecords: [{ levelNumber: 1, stars: 2, bestScore: 550, fewestMoves: 16 }],
    });
    await api.whenQueryingLeaderboard('00000000-0000-4000-8000-000000000002', 1);

    // Then
    api
      .thenPublishedLevelShouldHaveVersion(1)
      .thenUpdatedLevelShouldMatch({
        gameId: 'fake_sort',
        levelNumber: 1,
        difficulty: 'HARD',
        version: 2,
        config: { tubeCount: 6, colorCount: 5 },
      })
      .thenListedLevelsShouldHaveCountAndEtag(1, 'W/"levels-fake_sort-1-2"')
      .thenSyncedProgressShouldHaveBestScore(550)
      .thenLeaderboardShouldRank([
        { rank: 1, username: 'alice', score: 800 },
        { rank: 2, username: 'bob', score: 550 },
      ]);
    await api.thenStoredLevelShouldHaveTypedConfig(1, {
      kind: 'fake_sort',
      tubeCount: 6,
      colorCount: 5,
    });
  });

  it('should_reject_invalid_fake_sort_config_when_fourth_variant_parser_fails_validation', async () => {
    // Given
    api.givenFakeSortVariant();

    // When
    await api.whenPublishingLevel(1, { tubeCount: 4, colorCount: 4 });

    // Then
    api.thenShouldFailWith(ValidationDomainError, 'VALIDATION_ERROR');
  });

  it('should_support_levels_progress_and_leaderboard_when_synthetic_level_based_variant_is_registered', async () => {
    // Given
    api
      .givenSyntheticVariant({
        rawGameId: 'hexa_custom_test',
        mode: 'LEVEL_BASED',
        supportsLevels: true,
        supportsPerLevelLeaderboard: true,
      })
      .givenPlayer('00000000-0000-4000-8000-000000000001', 'alice', 'alice@example.com')
      .givenPlayer('00000000-0000-4000-8000-000000000002', 'bob', 'bob@example.com');

    // When
    await api.whenPublishingLevel(1, { gridRadius: 3, targetScore: 500 });
    await api.whenListingLevels();
    await api.whenSyncingProgress({
      userId: '00000000-0000-4000-8000-000000000001',
      levelRecords: [{ levelNumber: 1, stars: 3, bestScore: 650, fewestMoves: 8 }],
    });
    await api.whenSyncingProgress({
      userId: '00000000-0000-4000-8000-000000000002',
      levelRecords: [{ levelNumber: 1, stars: 2, bestScore: 400, fewestMoves: 10 }],
    });
    await api.whenQueryingLeaderboard('00000000-0000-4000-8000-000000000002', 1);

    // Then
    api
      .thenPublishedLevelShouldHaveVersion(1)
      .thenListedLevelsShouldHaveCountAndEtag(1, 'W/"levels-hexa_custom_test-1-1"')
      .thenSyncedProgressShouldHaveBestScore(400)
      .thenLeaderboardShouldRank([
        { rank: 1, username: 'alice', score: 650 },
        { rank: 2, username: 'bob', score: 400 },
      ]);
  });

  it('should_reject_invalid_level_config_when_synthetic_variant_parser_fails', async () => {
    // Given
    api.givenSyntheticVariant({
      rawGameId: 'hexa_custom_test',
      mode: 'LEVEL_BASED',
      supportsLevels: true,
      supportsPerLevelLeaderboard: true,
    });

    // When
    await api.whenPublishingLevel(1, { gridRadius: 1 });

    // Then
    api.thenShouldFailWith(ValidationDomainError, 'VALIDATION_ERROR');
  });

  it('should_support_endless_progress_and_reject_levels_when_synthetic_endless_variant_is_registered', async () => {
    // Given
    api
      .givenSyntheticVariant({
        rawGameId: 'hexa_custom_endless_test',
        mode: 'ENDLESS',
        supportsLevels: false,
        supportsPerLevelLeaderboard: false,
      })
      .givenPlayer('00000000-0000-4000-8000-000000000001', 'alice', 'alice@example.com');

    // When
    await api.whenSyncingProgress({
      userId: '00000000-0000-4000-8000-000000000001',
      bestScore: 1200,
    });
    await api.whenQueryingLeaderboard('00000000-0000-4000-8000-000000000001');

    // Then
    api
      .thenSyncedProgressShouldHaveBestScore(1200)
      .thenLeaderboardShouldRank([{ rank: 1, username: 'alice', score: 1200 }]);

    // When
    await api.whenListingLevels();

    // Then
    api.thenShouldFailWith(UnsupportedVariantOperationError, 'UNSUPPORTED_VARIANT_OPERATION');
  });
});
