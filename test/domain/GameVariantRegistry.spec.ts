import {
  GameId,
  GameVariantRegistry,
  UnsupportedVariantOperationError,
} from '../../src/shared/core/domain';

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

  it('should_allow_extending_registry_with_new_variant_when_descriptor_is_registered', () => {
    // Given
    const baseRegistry = GameVariantRegistry.createDefault();
    const customValidator = { validate: (): void => undefined };

    // When
    const extendedRegistry = baseRegistry.withVariant({
      gameId: GameId.HEXA_FIT,
      mode: 'LEVEL_BASED',
      supportsLevels: true,
      supportsPerLevelLeaderboard: true,
      levelConfigValidator: customValidator,
    });

    // Then
    expect(extendedRegistry.getDescriptor(GameId.HEXA_FIT).levelConfigValidator).toBe(
      customValidator,
    );
    expect(baseRegistry.getDescriptor(GameId.HEXA_FIT).levelConfigValidator).toBeUndefined();
  });
});
