import {
  UnsupportedGameIdError,
  UnsupportedVariantOperationError,
} from '../../src/shared/core/domain';
import { ListLevelsTestingApi } from '../_support/api/ListLevelsTestingApi';

describe('ListLevelsUseCase — Living Specification (UC-019 Read)', () => {
  it('should_return_levels_ordered_by_level_number_asc_with_weak_etag_when_variant_supports_levels', async () => {
    // Given
    const api = new ListLevelsTestingApi();
    await api.givenSeededLevel({ levelNumber: 3, difficulty: 'HARD', version: 2 });
    await api.givenSeededLevel({ levelNumber: 1, difficulty: 'EASY', version: 1 });
    await api.givenSeededLevel({ levelNumber: 2, difficulty: 'MEDIUM', version: 4 });

    // When
    await api.whenListingLevels({ gameId: 'hexa_fit' });

    // Then
    api.thenShouldReturnOrderedLevelNumbers([1, 2, 3]);
    api.thenEtagShouldBe('W/"levels-hexa_fit-3-4"');
    api.thenLastResultShouldBe({ gameId: 'hexa_fit' });
  });

  it('should_return_empty_list_and_zero_etag_when_no_levels_are_seeded', async () => {
    // Given
    const api = new ListLevelsTestingApi();

    // When
    await api.whenListingLevels({ gameId: 'hexa_fit' });

    // Then
    api.thenShouldReturnOrderedLevelNumbers([]);
    api.thenEtagShouldBe('W/"levels-hexa_fit-0-0"');
  });

  it('should_reject_endless_variants_when_listing_levels', async () => {
    // Given
    const api = new ListLevelsTestingApi();

    // When
    await api.whenListingLevels({ gameId: 'hexa_lines' });

    // Then
    api.thenShouldHaveFailedWith(UnsupportedVariantOperationError);

    // When
    await api.whenListingLevels({ gameId: 'hexa_merge' });

    // Then
    api.thenShouldHaveFailedWith(UnsupportedVariantOperationError);
  });

  it('should_reject_unknown_or_empty_game_id_when_listing_levels', async () => {
    // Given
    const api = new ListLevelsTestingApi();

    // When
    await api.whenListingLevels({ gameId: 'hexa_sort' });

    // Then
    api.thenShouldHaveFailedWith(UnsupportedGameIdError);
  });
});
