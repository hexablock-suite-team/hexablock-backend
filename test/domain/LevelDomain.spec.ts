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
    // Given
    const q = 2;
    const r = -3;

    // When
    const coord = Coord.of(q, r);
    const same = Coord.of(q, r);
    const other = Coord.of(1, r);

    // Then
    expect(coord.q).toBe(2);
    expect(coord.r).toBe(-3);
    expect(coord.equals(same)).toBe(true);
    expect(coord.equals(other)).toBe(false);
    expect(coord.toJSON()).toEqual({ q: 2, r: -3 });
  });

  it('should_reject_non_integer_coord_when_q_or_r_is_float_or_nan', () => {
    // Given
    const invalidCoords: Array<[number, number]> = [
      [1.5, 0],
      [0, Number.NaN],
      [Number.POSITIVE_INFINITY, 0],
    ];

    // When
    const attempts = invalidCoords.map(
      ([q, r]) =>
        () =>
          Coord.of(q, r),
    );

    // Then
    for (const attempt of attempts) {
      expect(attempt).toThrow(InvalidLevelConfigError);
    }
  });

  it('should_parse_supported_difficulties_and_reject_unknown_values_when_creating_difficulty', () => {
    // Given
    const supported = ['EASY', 'MEDIUM', 'HARD'];

    // When
    const [easy, medium, hard] = supported.map((value) => Difficulty.of(value));
    const createUnknown = () => Difficulty.of('EXTREME');

    // Then
    expect(easy.value).toBe('EASY');
    expect(medium.value).toBe('MEDIUM');
    expect(hard.value).toBe('HARD');
    expect(createUnknown).toThrow(InvalidLevelConfigError);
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

    // When
    const validate = () => validator.validate(raw);

    // Then
    expect(validate).toThrow(InvalidLevelAreaError);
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

    // When
    const validateFigureDup = () => validator.validate(duplicateInFigure);
    const validatePieceDup = () => validator.validate(duplicateInPiece);

    // Then
    expect(validateFigureDup).toThrow(InvalidLevelConfigError);
    expect(validatePieceDup).toThrow(InvalidLevelConfigError);
  });

  it('should_throw_invalid_level_config_error_when_figure_or_pieces_are_empty_or_malformed', () => {
    // Given
    const validator = new HexaFitLevelValidator();
    const malformedConfigs: unknown[] = [
      null,
      { figure: { cells: [] }, pieces: [] },
      {
        figure: { cells: [{ q: 0, r: 0 }] },
        pieces: [{ pieceId: '', cells: [{ q: 0, r: 0 }] }],
      },
      {
        ...validFitConfig(),
        parMoves: 0,
      },
    ];

    // When
    const attempts = malformedConfigs.map((cfg) => () => validator.validate(cfg));

    // Then
    for (const attempt of attempts) {
      expect(attempt).toThrow(InvalidLevelConfigError);
    }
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
