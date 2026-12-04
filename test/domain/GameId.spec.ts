import { GameId, UnsupportedGameIdError } from '../../src/shared/core/domain';

describe('GameId', () => {
  it('should_create_canonical_game_id_when_supported_variant_is_provided', () => {
    // Given
    const rawVariants = ['hexa_lines', 'hexa_fit', 'hexa_merge'];

    // When
    const created = rawVariants.map((raw) => GameId.of(raw));

    // Then
    expect(created.map((id) => id.value)).toEqual(['hexa_lines', 'hexa_fit', 'hexa_merge']);
    expect(GameId.isSupported('hexa_fit')).toBe(true);
  });

  it('should_reject_game_id_when_variant_is_unsupported_or_empty', () => {
    // Given
    const unsupportedVariant = 'hexa_sort';

    // When
    const createUnsupported = () => GameId.of(unsupportedVariant);
    const createEmpty = () => GameId.of('');
    const supported = GameId.isSupported(unsupportedVariant);

    // Then
    expect(createUnsupported).toThrow(UnsupportedGameIdError);
    expect(createEmpty).toThrow(UnsupportedGameIdError);
    expect(supported).toBe(false);
  });

  it('should_consider_game_ids_equal_when_values_match', () => {
    // Given
    const first = GameId.of('hexa_lines');
    const second = GameId.HEXA_LINES;
    const different = GameId.HEXA_MERGE;

    // When
    const matchesSame = first.equals(second);
    const matchesDifferent = first.equals(different);
    const stringValue = first.toString();

    // Then
    expect(matchesSame).toBe(true);
    expect(matchesDifferent).toBe(false);
    expect(stringValue).toBe('hexa_lines');
  });
});
