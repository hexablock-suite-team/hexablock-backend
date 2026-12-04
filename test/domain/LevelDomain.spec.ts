import {
  Coord,
  createLevelsVariantRegistry,
  Difficulty,
  FitLevelConfig,
  HexaFitLevelValidator,
  LevelDefinition,
  LevelVersion,
} from '../../src/modules/levels/core/domain';
import {
  GameId,
  InvalidLevelAreaError,
  InvalidLevelConfigError,
  UnsupportedVariantOperationError,
} from '../../src/shared/core/domain';

describe('Levels Pure Domain (UC-019)', () => {
  const FIXED_DATE = new Date('2026-12-04T12:00:00.000Z');

  function validFitConfig() {
    return {
      figure: {
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 0, r: 1 },
        ],
      },
      pieces: [
        {
          pieceId: 'p1',
          cells: [
            { q: 0, r: 0 },
            { q: 1, r: 0 },
          ],
        },
        {
          pieceId: 'p2',
          cells: [{ q: 0, r: 1 }],
        },
      ],
      parMoves: 2,
    };
  }

  it('should_create_coord_with_integer_axial_coordinates_when_valid', () => {
    // Given / When
    const coord = Coord.of(2, -3);
    const same = Coord.of(2, -3);
    const other = Coord.of(1, -3);

    // Then
    expect(coord.q).toBe(2);
    expect(coord.r).toBe(-3);
    expect(coord.equals(same)).toBe(true);
    expect(coord.equals(other)).toBe(false);
    expect(coord.toJSON()).toEqual({ q: 2, r: -3 });
  });

  it('should_reject_non_integer_coord_when_q_or_r_is_float_or_nan', () => {
    // Given / When / Then
    expect(() => Coord.of(1.5, 0)).toThrow(InvalidLevelConfigError);
    expect(() => Coord.of(0, Number.NaN)).toThrow(InvalidLevelConfigError);
    expect(() => Coord.of(Number.POSITIVE_INFINITY, 0)).toThrow(InvalidLevelConfigError);
  });

  it('should_parse_supported_difficulties_and_reject_unknown_values_when_creating_difficulty', () => {
    // Given / When
    const easy = Difficulty.of('EASY');
    const medium = Difficulty.of('MEDIUM');
    const hard = Difficulty.of('HARD');

    // Then
    expect(easy.value).toBe('EASY');
    expect(medium.value).toBe('MEDIUM');
    expect(hard.value).toBe('HARD');
    expect(() => Difficulty.of('EXTREME')).toThrow(InvalidLevelConfigError);
  });

  it('should_increment_level_version_monotonically_and_reject_non_positive_values_when_created', () => {
    // Given
    const v1 = LevelVersion.initial();

    // When
    const v2 = v1.increment();

    // Then
    expect(v1.value).toBe(1);
    expect(v2.value).toBe(2);
    expect(() => LevelVersion.of(0)).toThrow(InvalidLevelConfigError);
    expect(() => LevelVersion.of(1.5)).toThrow(InvalidLevelConfigError);
  });

  it('should_validate_hexa_fit_config_when_area_matches_and_coords_are_unique', () => {
    // Given
    const validator = new HexaFitLevelValidator();
    const raw = validFitConfig();

    // When
    const parsed = FitLevelConfig.fromRaw(raw);

    // Then
    expect(() => validator.validate(raw)).not.toThrow();
    expect(parsed.figure.cells).toHaveLength(3);
    expect(parsed.pieces).toHaveLength(2);
    expect(parsed.parMoves).toBe(2);
  });

  it('should_throw_invalid_level_area_error_when_piece_cell_sum_differs_from_figure_cells', () => {
    // Given
    const validator = new HexaFitLevelValidator();
    const raw = validFitConfig();
    raw.pieces[1].cells.push({ q: 1, r: 1 });

    // When / Then
    expect(() => validator.validate(raw)).toThrow(InvalidLevelAreaError);
  });

  it('should_throw_invalid_level_config_error_when_figure_or_piece_contains_duplicate_coords', () => {
    // Given
    const validator = new HexaFitLevelValidator();
    const duplicateInFigure = {
      figure: {
        cells: [
          { q: 0, r: 0 },
          { q: 0, r: 0 },
        ],
      },
      pieces: [
        {
          pieceId: 'p1',
          cells: [
            { q: 0, r: 0 },
            { q: 1, r: 0 },
          ],
        },
      ],
    };
    const duplicateInPiece = {
      figure: {
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
        ],
      },
      pieces: [
        {
          pieceId: 'p1',
          cells: [
            { q: 0, r: 0 },
            { q: 0, r: 0 },
          ],
        },
      ],
    };

    // When / Then
    expect(() => validator.validate(duplicateInFigure)).toThrow(InvalidLevelConfigError);
    expect(() => validator.validate(duplicateInPiece)).toThrow(InvalidLevelConfigError);
  });

  it('should_throw_invalid_level_config_error_when_figure_or_pieces_are_empty_or_malformed', () => {
    // Given
    const validator = new HexaFitLevelValidator();

    // When / Then
    expect(() => validator.validate(null)).toThrow(InvalidLevelConfigError);
    expect(() => validator.validate({ figure: { cells: [] }, pieces: [] })).toThrow(
      InvalidLevelConfigError,
    );
    expect(() =>
      validator.validate({
        figure: { cells: [{ q: 0, r: 0 }] },
        pieces: [{ pieceId: '', cells: [{ q: 0, r: 0 }] }],
      }),
    ).toThrow(InvalidLevelConfigError);
    expect(() =>
      validator.validate({
        ...validFitConfig(),
        parMoves: 0,
      }),
    ).toThrow(InvalidLevelConfigError);
  });

  it('should_create_level_definition_and_reject_endless_variants_when_using_variant_registry', () => {
    // Given
    const registry = createLevelsVariantRegistry();

    // When
    const level = LevelDefinition.create(
      {
        gameId: GameId.HEXA_FIT,
        levelNumber: 1,
        difficulty: Difficulty.of('EASY'),
        version: LevelVersion.initial(),
        config: validFitConfig(),
        updatedAt: FIXED_DATE,
      },
      registry,
    );

    // Then
    expect(level.gameId.equals(GameId.HEXA_FIT)).toBe(true);
    expect(level.levelNumber).toBe(1);
    expect(level.difficulty.value).toBe('EASY');
    expect(level.version.value).toBe(1);
    expect(() =>
      LevelDefinition.create(
        {
          gameId: GameId.HEXA_LINES,
          levelNumber: 1,
          difficulty: Difficulty.of('EASY'),
          version: LevelVersion.initial(),
          config: validFitConfig(),
          updatedAt: FIXED_DATE,
        },
        registry,
      ),
    ).toThrow(UnsupportedVariantOperationError);
    expect(() =>
      LevelDefinition.create(
        {
          gameId: GameId.HEXA_FIT,
          levelNumber: 0,
          difficulty: Difficulty.of('EASY'),
          version: LevelVersion.initial(),
          config: validFitConfig(),
          updatedAt: FIXED_DATE,
        },
        registry,
      ),
    ).toThrow(InvalidLevelConfigError);
  });

  it('should_increment_version_and_preserve_immutability_when_updating_level_definition', () => {
    // Given
    const registry = createLevelsVariantRegistry();
    const initial = LevelDefinition.create(
      {
        gameId: GameId.HEXA_FIT,
        levelNumber: 4,
        difficulty: Difficulty.of('EASY'),
        version: LevelVersion.initial(),
        config: validFitConfig(),
        updatedAt: FIXED_DATE,
      },
      registry,
    );
    const updatedConfig = {
      ...validFitConfig(),
      parMoves: 3,
    };
    const nextDate = new Date('2026-12-04T15:00:00.000Z');

    // When
    const updated = initial.update(
      {
        difficulty: Difficulty.of('HARD'),
        config: updatedConfig,
        updatedAt: nextDate,
      },
      registry,
    );

    // Then
    expect(updated.version.value).toBe(2);
    expect(updated.difficulty.value).toBe('HARD');
    expect(updated.config).toEqual(updatedConfig);
    expect(updated.updatedAt).toEqual(nextDate);
    expect(initial.version.value).toBe(1);
    expect(initial.difficulty.value).toBe('EASY');
  });
});
