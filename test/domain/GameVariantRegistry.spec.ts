import {
  GameId,
  GameVariantRegistry,
  ILevelConfigParser,
  InvalidLevelConfigError,
  UnsupportedGameIdError,
  UnsupportedVariantOperationError,
  VariantLevelConfig,
} from '../../src/shared/core/domain';

interface FakeSortConfig extends VariantLevelConfig {
  readonly kind: 'fake_sort';
  readonly tubeCount: number;
}

class FakeSortConfigParser implements ILevelConfigParser<FakeSortConfig> {
  public parse(raw: unknown): FakeSortConfig {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw new InvalidLevelConfigError('FakeSort config must be an object.');
    }
    const tubeCount = (raw as { tubeCount?: unknown }).tubeCount;
    if (typeof tubeCount !== 'number' || !Number.isInteger(tubeCount) || tubeCount < 2) {
      throw new InvalidLevelConfigError('FakeSort config requires integer tubeCount >= 2.');
    }
    return Object.freeze({ kind: 'fake_sort' as const, tubeCount });
  }

  public toJSON(config: FakeSortConfig): Record<string, unknown> {
    return { tubeCount: config.tubeCount };
  }
}

describe('GameVariantRegistry', () => {
  it('should_register_all_three_active_variants_when_default_registry_is_created', () => {
    // Given
    const registry = GameVariantRegistry.createDefault();

    // When
    const descriptors = registry.listDescriptors();
    const supportedIds = registry.supportedGameIds().map((id) => id.value);

    // Then
    expect(supportedIds).toEqual(['hexa_lines', 'hexa_fit', 'hexa_merge']);
    expect(supportedIds).not.toContain('hexa_sort');
    expect(descriptors).toHaveLength(3);
    expect(registry.getDescriptor(GameId.HEXA_LINES).mode).toBe('ENDLESS');
    expect(registry.getDescriptor(GameId.HEXA_MERGE).mode).toBe('ENDLESS');
    expect(registry.getDescriptor(GameId.HEXA_FIT).mode).toBe('LEVEL_BASED');
  });

  it('should_reject_unregistered_game_id_when_slug_is_valid_but_absent_from_registry', () => {
    // Given
    const registry = GameVariantRegistry.createDefault();
    const unregisteredSlug = GameId.of('hexa_sort');

    // When
    const isSupported = registry.isSupported(unregisteredSlug);
    const lookup = () => registry.getDescriptor(unregisteredSlug);

    // Then
    expect(isSupported).toBe(false);
    expect(lookup).toThrow(UnsupportedGameIdError);
  });

  it('should_report_level_capabilities_when_querying_by_game_id', () => {
    // Given
    const registry = GameVariantRegistry.createDefault();

    // When
    const lines = registry.getDescriptor(GameId.HEXA_LINES);
    const merge = registry.getDescriptor(GameId.HEXA_MERGE);
    const fit = registry.getDescriptor(GameId.HEXA_FIT);

    // Then
    expect(registry.isEndless(GameId.HEXA_LINES)).toBe(true);
    expect(registry.isLevelBased(GameId.HEXA_LINES)).toBe(false);
    expect(lines.supportsLevels).toBe(false);
    expect(lines.supportsPerLevelLeaderboard).toBe(false);

    expect(registry.isEndless(GameId.HEXA_MERGE)).toBe(true);
    expect(merge.supportsLevels).toBe(false);
    expect(merge.supportsPerLevelLeaderboard).toBe(false);

    expect(registry.isLevelBased(GameId.HEXA_FIT)).toBe(true);
    expect(registry.isEndless(GameId.HEXA_FIT)).toBe(false);
    expect(fit.supportsLevels).toBe(true);
    expect(fit.supportsPerLevelLeaderboard).toBe(true);
  });

  it('should_throw_unsupported_variant_operation_when_asserting_levels_on_endless_variant', () => {
    // Given
    const registry = GameVariantRegistry.createDefault();

    // When
    const assertLines = () => registry.assertSupportsLevels(GameId.HEXA_LINES);
    const assertMerge = () => registry.assertSupportsLevels(GameId.HEXA_MERGE);
    const fitDescriptor = registry.assertSupportsLevels(GameId.HEXA_FIT);

    // Then
    expect(assertLines).toThrow(UnsupportedVariantOperationError);
    expect(assertMerge).toThrow(UnsupportedVariantOperationError);
    expect(fitDescriptor.gameId.equals(GameId.HEXA_FIT)).toBe(true);
  });

  it('should_allow_extending_registry_with_fourth_variant_parser_when_descriptor_is_registered', () => {
    // Given
    const baseRegistry = GameVariantRegistry.createDefault();
    const fakeSortId = GameId.of('fake_sort');
    const customParser = new FakeSortConfigParser();

    // When
    const extendedRegistry = baseRegistry.withVariant<FakeSortConfig>({
      gameId: fakeSortId,
      mode: 'LEVEL_BASED',
      supportsLevels: true,
      supportsPerLevelLeaderboard: true,
      levelConfigParser: customParser,
    });
    const resolvedParser = extendedRegistry.getRequiredLevelConfigParser(fakeSortId);
    const parsed = resolvedParser.parse({ tubeCount: 5 });

    // Then
    expect(extendedRegistry.isSupported(fakeSortId)).toBe(true);
    expect(baseRegistry.isSupported(fakeSortId)).toBe(false);
    expect(resolvedParser).toBe(customParser);
    expect(parsed).toEqual({ kind: 'fake_sort', tubeCount: 5 });
    expect(resolvedParser.toJSON(parsed)).toEqual({ tubeCount: 5 });
  });
});
