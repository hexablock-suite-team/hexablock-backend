import { DifficultyLiteral } from '../../core/domain';

export interface SeedLevelSpec {
  readonly levelNumber: number;
  readonly difficulty: DifficultyLiteral;
  readonly pieces: ReadonlyArray<{
    readonly pieceId: string;
    readonly cells: ReadonlyArray<{ readonly q: number; readonly r: number }>;
  }>;
  readonly parMoves: number;
}

/**
 * 15 distinct, contiguous, tileable `hexa_fit` levels across `EASY`, `MEDIUM`, and `HARD`.
 * Each level's `figure.cells` is derived from the disjoint union of its `pieces[].cells`
 * so every fixture is guaranteed 100% tileable by construction.
 */
export const HEXA_FIT_SEED_LEVELS: readonly SeedLevelSpec[] = [
  // EASY (1-5)
  {
    levelNumber: 1,
    difficulty: 'EASY',
    parMoves: 2,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
        ],
      },
      { pieceId: 'p2', cells: [{ q: 0, r: 1 }] },
    ],
  },
  {
    levelNumber: 2,
    difficulty: 'EASY',
    parMoves: 2,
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
        cells: [
          { q: 0, r: 1 },
          { q: 1, r: 1 },
        ],
      },
    ],
  },
  {
    levelNumber: 3,
    difficulty: 'EASY',
    parMoves: 2,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 2, r: 0 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: 0, r: 1 },
          { q: 1, r: 1 },
        ],
      },
    ],
  },
  {
    levelNumber: 4,
    difficulty: 'EASY',
    parMoves: 3,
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
        cells: [
          { q: 0, r: 1 },
          { q: -1, r: 1 },
        ],
      },
      { pieceId: 'p3', cells: [{ q: 1, r: -1 }] },
    ],
  },
  {
    levelNumber: 5,
    difficulty: 'EASY',
    parMoves: 3,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 0, r: 1 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: 1, r: 1 },
          { q: 2, r: 0 },
        ],
      },
    ],
  },
  // MEDIUM (6-10)
  {
    levelNumber: 6,
    difficulty: 'MEDIUM',
    parMoves: 3,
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
        cells: [
          { q: 0, r: 1 },
          { q: 1, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: 2, r: 0 },
          { q: 2, r: 1 },
        ],
      },
    ],
  },
  {
    levelNumber: 7,
    difficulty: 'MEDIUM',
    parMoves: 3,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 1, r: -1 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: 0, r: 1 },
          { q: -1, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: -1, r: 0 },
          { q: 0, r: -1 },
        ],
      },
    ],
  },
  {
    levelNumber: 8,
    difficulty: 'MEDIUM',
    parMoves: 3,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 2, r: 0 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: 0, r: 1 },
          { q: 1, r: 1 },
          { q: 2, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: 0, r: 2 },
          { q: 1, r: 2 },
        ],
      },
    ],
  },
  {
    levelNumber: 9,
    difficulty: 'MEDIUM',
    parMoves: 4,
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
        cells: [
          { q: 0, r: 1 },
          { q: 1, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: 2, r: -1 },
          { q: 2, r: 0 },
        ],
      },
      {
        pieceId: 'p4',
        cells: [
          { q: -1, r: 1 },
          { q: -1, r: 2 },
        ],
      },
    ],
  },
  {
    levelNumber: 10,
    difficulty: 'MEDIUM',
    parMoves: 4,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 0, r: 1 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: -1, r: 0 },
          { q: -1, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: 0, r: -1 },
          { q: 1, r: -1 },
        ],
      },
      {
        pieceId: 'p4',
        cells: [{ q: 1, r: 1 }],
      },
    ],
  },
  // HARD (11-15)
  {
    levelNumber: 11,
    difficulty: 'HARD',
    parMoves: 4,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 2, r: 0 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: 0, r: 1 },
          { q: 1, r: 1 },
          { q: 2, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: 0, r: 2 },
          { q: 1, r: 2 },
        ],
      },
      {
        pieceId: 'p4',
        cells: [
          { q: 2, r: 2 },
          { q: 3, r: 1 },
        ],
      },
    ],
  },
  {
    levelNumber: 12,
    difficulty: 'HARD',
    parMoves: 4,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 0, r: 1 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: 1, r: 1 },
          { q: 2, r: 0 },
          { q: 2, r: -1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: -1, r: 1 },
          { q: -1, r: 2 },
          { q: 0, r: 2 },
        ],
      },
      {
        pieceId: 'p4',
        cells: [
          { q: 0, r: -1 },
          { q: 1, r: -1 },
        ],
      },
    ],
  },
  {
    levelNumber: 13,
    difficulty: 'HARD',
    parMoves: 4,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 2, r: 0 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: -1, r: 1 },
          { q: 0, r: 1 },
          { q: 1, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: -1, r: 2 },
          { q: 0, r: 2 },
          { q: 1, r: 2 },
        ],
      },
      {
        pieceId: 'p4',
        cells: [
          { q: 2, r: 1 },
          { q: 2, r: 2 },
        ],
      },
    ],
  },
  {
    levelNumber: 14,
    difficulty: 'HARD',
    parMoves: 5,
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
        cells: [
          { q: 2, r: 0 },
          { q: 2, r: 1 },
          { q: 1, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: 0, r: 1 },
          { q: -1, r: 1 },
          { q: -1, r: 0 },
        ],
      },
      {
        pieceId: 'p4',
        cells: [
          { q: 0, r: -1 },
          { q: 1, r: -1 },
        ],
      },
      {
        pieceId: 'p5',
        cells: [
          { q: -1, r: 2 },
          { q: 0, r: 2 },
        ],
      },
    ],
  },
  {
    levelNumber: 15,
    difficulty: 'HARD',
    parMoves: 5,
    pieces: [
      {
        pieceId: 'p1',
        cells: [
          { q: 0, r: 0 },
          { q: 1, r: 0 },
          { q: 2, r: 0 },
        ],
      },
      {
        pieceId: 'p2',
        cells: [
          { q: 0, r: 1 },
          { q: 1, r: 1 },
        ],
      },
      {
        pieceId: 'p3',
        cells: [
          { q: 2, r: 1 },
          { q: 3, r: 0 },
          { q: 3, r: -1 },
        ],
      },
      {
        pieceId: 'p4',
        cells: [
          { q: -1, r: 1 },
          { q: -1, r: 2 },
        ],
      },
      {
        pieceId: 'p5',
        cells: [
          { q: 0, r: 2 },
          { q: 1, r: 2 },
        ],
      },
    ],
  },
];
