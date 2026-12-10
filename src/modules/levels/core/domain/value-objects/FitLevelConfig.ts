import {
  InvalidLevelAreaError,
  InvalidLevelConfigError,
  VariantLevelConfig,
} from '../../../../../shared/core/domain';
import { Coord, CoordLiteral } from './Coord';

export interface FitFigure {
  readonly cells: readonly Coord[];
}

export interface FitPiece {
  readonly pieceId: string;
  readonly cells: readonly Coord[];
}

export type FitLevelConfigLiteral = {
  readonly figure: { readonly cells: readonly CoordLiteral[] };
  readonly pieces: readonly {
    readonly pieceId: string;
    readonly cells: readonly CoordLiteral[];
  }[];
  readonly parMoves?: number;
};

function parseUniqueCoordList(rawCells: unknown, context: string): readonly Coord[] {
  if (!Array.isArray(rawCells) || rawCells.length === 0) {
    throw new InvalidLevelConfigError(`${context}.cells must be a non-empty array.`);
  }

  const seen = new Set<string>();
  const coords: Coord[] = [];
  for (let i = 0; i < rawCells.length; i += 1) {
    const coord = Coord.fromUnknown(rawCells[i], `${context}.cells[${i}]`);
    const key = coord.key();
    if (seen.has(key)) {
      throw new InvalidLevelConfigError(
        `${context}.cells contains duplicate coordinate (${coord.q}, ${coord.r}).`,
      );
    }
    seen.add(key);
    coords.push(coord);
  }
  return Object.freeze(coords);
}

/**
 * Validated `hexa_fit` level payload (`Shape` `figure.cells` + `Piece` `pieces[].cells`).
 */
export class FitLevelConfig implements VariantLevelConfig {
  public readonly kind = 'hexa_fit' as const;
  public readonly figure: FitFigure;
  public readonly pieces: readonly FitPiece[];
  public readonly parMoves?: number;

  private constructor(figure: FitFigure, pieces: readonly FitPiece[], parMoves?: number) {
    this.figure = Object.freeze({ cells: figure.cells });
    this.pieces = Object.freeze(pieces.map((p) => Object.freeze({ ...p })));
    this.parMoves = parMoves;
    Object.freeze(this);
  }

  public static fromRaw(raw: unknown): FitLevelConfig {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw new InvalidLevelConfigError('Level config must be a JSON object.');
    }

    const candidate = raw as {
      figure?: unknown;
      pieces?: unknown;
      parMoves?: unknown;
    };

    if (
      typeof candidate.figure !== 'object' ||
      candidate.figure === null ||
      Array.isArray(candidate.figure)
    ) {
      throw new InvalidLevelConfigError('Level config must contain a figure object.');
    }

    const figureCells = parseUniqueCoordList(
      (candidate.figure as { cells?: unknown }).cells,
      'config.figure',
    );

    if (!Array.isArray(candidate.pieces) || candidate.pieces.length === 0) {
      throw new InvalidLevelConfigError('config.pieces must be a non-empty array.');
    }

    const pieces: FitPiece[] = [];
    let pieceAreaSum = 0;
    for (let i = 0; i < candidate.pieces.length; i += 1) {
      const rawPiece = candidate.pieces[i];
      if (typeof rawPiece !== 'object' || rawPiece === null || Array.isArray(rawPiece)) {
        throw new InvalidLevelConfigError(`config.pieces[${i}] must be an object.`);
      }
      const pieceObj = rawPiece as { pieceId?: unknown; cells?: unknown };
      if (typeof pieceObj.pieceId !== 'string' || pieceObj.pieceId.trim().length === 0) {
        throw new InvalidLevelConfigError(
          `config.pieces[${i}].pieceId must be a non-empty string.`,
        );
      }
      const pieceCells = parseUniqueCoordList(pieceObj.cells, `config.pieces[${i}]`);
      pieceAreaSum += pieceCells.length;
      pieces.push({ pieceId: pieceObj.pieceId.trim(), cells: pieceCells });
    }

    if (candidate.parMoves !== undefined) {
      if (
        typeof candidate.parMoves !== 'number' ||
        !Number.isInteger(candidate.parMoves) ||
        candidate.parMoves < 1
      ) {
        throw new InvalidLevelConfigError('config.parMoves must be an integer >= 1 when provided.');
      }
    }

    if (pieceAreaSum !== figureCells.length) {
      throw new InvalidLevelAreaError(pieceAreaSum, figureCells.length);
    }

    return new FitLevelConfig(
      { cells: figureCells },
      pieces,
      candidate.parMoves as number | undefined,
    );
  }

  public toJSON(): FitLevelConfigLiteral {
    return {
      figure: {
        cells: this.figure.cells.map((c) => c.toJSON()),
      },
      pieces: this.pieces.map((p) => ({
        pieceId: p.pieceId,
        cells: p.cells.map((c) => c.toJSON()),
      })),
      ...(this.parMoves !== undefined ? { parMoves: this.parMoves } : {}),
    };
  }
}
