import { GameId, UnsupportedGameIdError } from '../../src/shared/core/domain';

describe('GameId', () => {
  it('should_create_canonical_game_id_when_valid_slug_is_provided', () => {
    // Given
    const rawSlugs = ['hexa_lines', 'hexa_fit', 'hexa_merge', 'fake_sort', 'hexa_custom_v2'];

    // When
    const created = rawSlugs.map((raw) => GameId.of(raw));

    // Then
    expect(created.map((id) => id.value)).toEqual(rawSlugs);
    expect(GameId.isValidSlug('hexa_fit')).toBe(true);
    expect(GameId.isValidSlug('fake_sort')).toBe(true);
  });

  it('should_reject_game_id_when_slug_format_is_invalid_or_empty', () => {
    // Given
    const invalidSlugs = [
      '',
      '   ',
      'a',
      'a'.repeat(33),
      '1hexa',
      '_hexa',
      'Hexa_Fit',
      'hexa-fit',
      'hexa sort',
    ];

    // When
    const attempts = invalidSlugs.map((raw) => () => GameId.of(raw));

    // Then
    for (const attempt of attempts) {
      expect(attempt).toThrow(UnsupportedGameIdError);
    }
    for (const raw of invalidSlugs) {
      expect(GameId.isValidSlug(raw)).toBe(false);
    }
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
