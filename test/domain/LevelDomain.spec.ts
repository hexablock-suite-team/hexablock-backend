import {
  Coord,
  createLevelsVariantRegistry,
  Difficulty,
  FitLevelConfig,
  HexaFitLevelConfigParser,
  LevelDefinition,
  LevelVersion,
} from '../../src/modules/levels/core/domain';
import {
  GameId,
  GameVariantRegistry,
  ILevelConfigParser,
  InvalidLevelAreaError,
  InvalidLevelConfigError,
  UnsupportedVariantOperationError,
  VariantLevelConfig,
} from '../../src/shared/core/domain';

interface FakeSortConfig extends VariantLevelConfig {
  readonly kind: 'fake_sort';
  readonly tubeCount: number;
  readonly maxDepth: number;
}

class FakeSortLevelConfigParser implements ILevelConfigParser<FakeSortConfig> {
  public parse(raw: unknown): FakeSortConfig {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw new InvalidLevelConfigError('FakeSort config must be an object.');
    }
    const candidate = raw as { tubeCount?: unknown; maxDepth?: unknown };
    if (
      typeof candidate.tubeCount !== 'number' ||
      !Number.isInteger(candidate.tubeCount) ||
      candidate.tubeCount < 2 ||
      typeof candidate.maxDepth !== 'number' ||
      !Number.isInteger(candidate.maxDepth) ||
      candidate.maxDepth < 1
    ) {
      throw new InvalidLevelConfigError(
        'FakeSort config requires tubeCount >= 2 and maxDepth >= 1.',
      );
    }
    return Object.freeze({
      kind: 'fake_sort' as const,
      tubeCount: candidate.tubeCount,
      maxDepth: candidate.maxDepth,
    });
  }

  public toJSON(config: FakeSortConfig): Record<string, unknown> {
    return {
      tubeCount: config.tubeCount,
      maxDepth: config.maxDepth,
    };
  }
}

describe('Levels Pure Domain (UC-019)', () => {
  const FIXED_DATE = new Date('2026-12-04T12:00:00.000Z');
  const fitParser = new HexaFitLevelConfigParser();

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

  it('should_parse_and_serialize_hexa_fit_config_when_area_matches_and_coords_are_unique', () => {
    // Given
    const raw = validFitConfig();

    // When
    const parsed = fitParser.parse(raw);
    const serialized = fitParser.toJSON(parsed);

    // Then
    expect(parsed).toBeInstanceOf(FitLevelConfig);
    expect(parsed.kind).toBe('hexa_fit');
    expect(parsed.figure.cells).toHaveLength(3);
    expect(parsed.pieces).toHaveLength(2);
    expect(parsed.parMoves).toBe(2);
    expect(serialized).toEqual(raw);
  });

  it('should_throw_invalid_level_area_error_when_piece_cell_sum_differs_from_figure_cells', () => {
    // Given
    const raw = validFitConfig();
    raw.pieces[1].cells.push({ q: 1, r: 1 });

    // When
    const parseInvalidArea = () => fitParser.parse(raw);

    // Then
    expect(parseInvalidArea).toThrow(InvalidLevelAreaError);
  });

  it('should_throw_invalid_level_config_error_when_figure_or_piece_contains_duplicate_coords', () => {
    // Given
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
    const parseFigureDup = () => fitParser.parse(duplicateInFigure);
    const parsePieceDup = () => fitParser.parse(duplicateInPiece);

    // Then
    expect(parseFigureDup).toThrow(InvalidLevelConfigError);
    expect(parsePieceDup).toThrow(InvalidLevelConfigError);
  });

  it('should_throw_invalid_level_config_error_when_figure_or_pieces_are_empty_or_malformed', () => {
    // Given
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
    const attempts = malformedConfigs.map((cfg) => () => fitParser.parse(cfg));

    // Then
    for (const attempt of attempts) {
      expect(attempt).toThrow(InvalidLevelConfigError);
    }
  });

  it('should_parse_and_round_trip_par_seconds_level_id_and_solution_when_hexa_fit_config_has_them', () => {
    // Given
    const raw = {
      ...validFitConfig(),
      parSeconds: 35,
      levelId: 'hexa_fit_01',
      solution: [
        { pieceId: 'p1', rotation: 0, origin: { q: 0, r: 0 } },
        { pieceId: 'p2', rotation: 5, origin: { q: 0, r: 1 } },
      ],
    };

    // When
    const parsed = fitParser.parse(raw);
    const serialized = fitParser.toJSON(parsed);

    // Then
    expect(parsed.parMoves).toBe(2);
    expect(parsed.parSeconds).toBe(35);
    expect(parsed.levelId).toBe('hexa_fit_01');
    expect(parsed.solution).toHaveLength(2);
    expect(parsed.solution![1].rotation).toBe(5);
    expect(parsed.solution![1].origin.equals(Coord.of(0, 1))).toBe(true);
    expect(serialized).toEqual(raw);
  });

  it('should_trim_level_id_when_it_has_surrounding_whitespace', () => {
    // Given
    const raw = { ...validFitConfig(), levelId: '  hexa_fit_02  ' };

    // When
    const parsed = fitParser.parse(raw);

    // Then
    expect(parsed.levelId).toBe('hexa_fit_02');
  });

  it('should_ignore_order_like_any_unknown_field_when_hexa_fit_config_contains_it', () => {
    // Given
    const raw = { ...validFitConfig(), order: 7 };

    // When
    const serialized = fitParser.toJSON(fitParser.parse(raw));

    // Then
    expect(serialized).not.toHaveProperty('order');
    expect(serialized).toEqual(validFitConfig());
  });

  it('should_throw_invalid_level_config_error_when_par_seconds_level_id_or_solution_are_invalid', () => {
    // Given
    const step = (pieceId: unknown, rotation: unknown, origin: unknown = { q: 0, r: 0 }) => ({
      pieceId,
      rotation,
      origin,
    });
    const invalidConfigs: unknown[] = [
      { ...validFitConfig(), parSeconds: 0 },
      { ...validFitConfig(), parSeconds: -5 },
      { ...validFitConfig(), parSeconds: 2.5 },
      { ...validFitConfig(), parSeconds: '35' },
      { ...validFitConfig(), levelId: '' },
      { ...validFitConfig(), levelId: '   ' },
      { ...validFitConfig(), levelId: 12 },
      { ...validFitConfig(), solution: [] },
      { ...validFitConfig(), solution: [step('p1', 6)] },
      { ...validFitConfig(), solution: [step('p1', -1)] },
      { ...validFitConfig(), solution: [step('p1', 1.5)] },
      { ...validFitConfig(), solution: [step('p9', 0)] },
      { ...validFitConfig(), solution: [step('p1', 0), step('p1', 1)] },
      { ...validFitConfig(), solution: [step('p1', 0, { q: 0.5, r: 0 })] },
      { ...validFitConfig(), solution: ['p1'] },
    ];

    // When
    const attempts = invalidConfigs.map((cfg) => () => fitParser.parse(cfg));

    // Then
    for (const attempt of attempts) {
      expect(attempt).toThrow(InvalidLevelConfigError);
    }
  });

  it('should_create_bounded_generic_level_definition_and_reject_endless_variants_when_using_registry', () => {
    // Given
    const registry = createLevelsVariantRegistry();
    const parsedConfig = fitParser.parse(validFitConfig());

    // When
    const level: LevelDefinition<FitLevelConfig> = LevelDefinition.create(
      {
        gameId: GameId.HEXA_FIT,
        levelNumber: 1,
        difficulty: Difficulty.of('EASY'),
        version: LevelVersion.initial(),
        config: parsedConfig,
        updatedAt: FIXED_DATE,
      },
      registry,
    );

    // Then
    expect(level.gameId.equals(GameId.HEXA_FIT)).toBe(true);
    expect(level.levelNumber).toBe(1);
    expect(level.difficulty.value).toBe('EASY');
    expect(level.version.value).toBe(1);
    expect(level.config.kind).toBe('hexa_fit');
    expect(level.config.parMoves).toBe(2);
    expect(() =>
      LevelDefinition.create(
        {
          gameId: GameId.HEXA_LINES,
          levelNumber: 1,
          difficulty: Difficulty.of('EASY'),
          version: LevelVersion.initial(),
          config: parsedConfig,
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
          config: parsedConfig,
          updatedAt: FIXED_DATE,
        },
        registry,
      ),
    ).toThrow(InvalidLevelConfigError);
  });

  it('should_increment_version_and_preserve_typed_config_immutability_when_updating_level_definition', () => {
    // Given
    const registry = createLevelsVariantRegistry();
    const initial = LevelDefinition.create(
      {
        gameId: GameId.HEXA_FIT,
        levelNumber: 4,
        difficulty: Difficulty.of('EASY'),
        version: LevelVersion.initial(),
        config: fitParser.parse(validFitConfig()),
        updatedAt: FIXED_DATE,
      },
      registry,
    );
    const updatedConfig = fitParser.parse({
      ...validFitConfig(),
      parMoves: 3,
    });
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
    expect(updated.config.parMoves).toBe(3);
    expect(updated.updatedAt).toEqual(nextDate);
    expect(initial.version.value).toBe(1);
    expect(initial.difficulty.value).toBe('EASY');
    expect(initial.config.parMoves).toBe(2);
  });

  it('should_type_level_definition_with_custom_config_when_fourth_variant_parser_is_registered', () => {
    // Given
    const fakeSortId = GameId.of('fake_sort');
    const fakeSortParser = new FakeSortLevelConfigParser();
    const registry = GameVariantRegistry.createDefault().withVariant<FakeSortConfig>({
      gameId: fakeSortId,
      mode: 'LEVEL_BASED',
      supportsLevels: true,
      supportsPerLevelLeaderboard: true,
      levelConfigParser: fakeSortParser,
    });

    // When
    const parsedConfig = fakeSortParser.parse({ tubeCount: 6, maxDepth: 4 });
    const level: LevelDefinition<FakeSortConfig> = LevelDefinition.create(
      {
        gameId: fakeSortId,
        levelNumber: 1,
        difficulty: Difficulty.MEDIUM,
        version: LevelVersion.initial(),
        config: parsedConfig,
        updatedAt: FIXED_DATE,
      },
      registry,
    );

    // Then
    expect(level.gameId.value).toBe('fake_sort');
    expect(level.config.kind).toBe('fake_sort');
    expect(level.config.tubeCount).toBe(6);
    expect(level.config.maxDepth).toBe(4);
    expect(fakeSortParser.toJSON(level.config)).toEqual({ tubeCount: 6, maxDepth: 4 });
  });
});
