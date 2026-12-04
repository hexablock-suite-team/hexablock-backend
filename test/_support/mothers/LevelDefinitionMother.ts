import {
  createLevelsVariantRegistry,
  Difficulty,
  DifficultyLiteral,
  LevelDefinition,
  LevelVersion,
} from '../../../src/modules/levels/core/domain';
import { ActiveGameIdLiteral, GameId } from '../../../src/shared/core/domain';

export interface LevelDefinitionMotherOverrides {
  readonly gameId?: ActiveGameIdLiteral;
  readonly levelNumber?: number;
  readonly difficulty?: DifficultyLiteral;
  readonly version?: number;
  readonly config?: Record<string, unknown>;
  readonly updatedAt?: Date;
}

const DEFAULT_CONFIG = {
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

export class LevelDefinitionMother {
  private static readonly REGISTRY = createLevelsVariantRegistry();

  public static hexaFit(overrides: LevelDefinitionMotherOverrides = {}): LevelDefinition {
    return LevelDefinition.create(
      {
        gameId: GameId.of(overrides.gameId ?? 'hexa_fit'),
        levelNumber: overrides.levelNumber ?? 1,
        difficulty: Difficulty.of(overrides.difficulty ?? 'EASY'),
        version: LevelVersion.of(overrides.version ?? 1),
        config: overrides.config ?? DEFAULT_CONFIG,
        updatedAt: overrides.updatedAt ?? new Date('2026-12-04T12:00:00.000Z'),
      },
      LevelDefinitionMother.REGISTRY,
    );
  }
}
