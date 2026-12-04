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

    // When / Then
    expect(() => GameId.of(unsupportedVariant)).toThrow(UnsupportedGameIdError);
    expect(() => GameId.of('')).toThrow(UnsupportedGameIdError);
    expect(GameId.isSupported(unsupportedVariant)).toBe(false);
  });

  it('should_consider_game_ids_equal_when_values_match', () => {
    // Given
    const first = GameId.of('hexa_lines');
    const second = GameId.HEXA_LINES;
    const different = GameId.HEXA_MERGE;

    // When / Then
    expect(first.equals(second)).toBe(true);
    expect(first.equals(different)).toBe(false);
    expect(first.toString()).toBe('hexa_lines');
  });
});
