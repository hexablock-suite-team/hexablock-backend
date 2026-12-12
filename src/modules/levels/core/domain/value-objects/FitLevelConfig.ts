import {
  InvalidLevelAreaError,
  InvalidLevelConfigError,
  VariantLevelConfig,
} from '../../../../../shared/core/domain';
import { Coord, CoordLiteral } from './Coord';

/** Number of distinct rotations of a piece on a hex grid (60-degree steps). */
export const FIT_ROTATION_COUNT = 6;

export interface FitFigure {
  readonly cells: readonly Coord[];
}

export interface FitPiece {
  readonly pieceId: string;
  readonly cells: readonly Coord[];
}

/** One placement of the reference solution: which piece, how rotated, and where. */
export interface FitSolutionStep {
  readonly pieceId: string;
  readonly rotation: number;
  readonly origin: Coord;
}

export type FitLevelConfigLiteral = {
  readonly figure: { readonly cells: readonly CoordLiteral[] };
  readonly pieces: readonly {
    readonly pieceId: string;
    readonly cells: readonly CoordLiteral[];
  }[];
  readonly parMoves?: number;
  readonly parSeconds?: number;
  readonly levelId?: string;
  readonly solution?: readonly {
    readonly pieceId: string;
    readonly rotation: number;
    readonly origin: CoordLiteral;
  }[];
};

interface FitLevelConfigProps {
  readonly figure: FitFigure;
  readonly pieces: readonly FitPiece[];
  readonly parMoves?: number;
  readonly parSeconds?: number;
  readonly levelId?: string;
  readonly solution?: readonly FitSolutionStep[];
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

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

function parseOptionalPositiveInteger(raw: unknown, field: string): number | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw) || raw < 1) {
    throw new InvalidLevelConfigError(`config.${field} must be an integer >= 1 when provided.`);
  }
  return raw;
}

function parseOptionalLevelId(raw: unknown): string | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (typeof raw !== 'string' || raw.trim().length === 0) {
    throw new InvalidLevelConfigError('config.levelId must be a non-empty string when provided.');
  }
  return raw.trim();
}

function parseOptionalSolution(
  raw: unknown,
  pieces: readonly FitPiece[],
): readonly FitSolutionStep[] | undefined {
  if (raw === undefined) {
    return undefined;
  }
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new InvalidLevelConfigError('config.solution must be a non-empty array when provided.');
  }

  const knownPieceIds = new Set(pieces.map((piece) => piece.pieceId));
  const placedPieceIds = new Set<string>();
  const steps: FitSolutionStep[] = [];
  for (let i = 0; i < raw.length; i += 1) {
    const context = `config.solution[${i}]`;
    const rawStep: unknown = raw[i];
    if (!isPlainObject(rawStep)) {
      throw new InvalidLevelConfigError(`${context} must be an object.`);
    }

    const { pieceId, rotation, origin } = rawStep;
    if (typeof pieceId !== 'string' || !knownPieceIds.has(pieceId.trim())) {
      throw new InvalidLevelConfigError(
        `${context}.pieceId must reference one of the level's pieces.`,
      );
    }
    const normalizedPieceId = pieceId.trim();
    if (placedPieceIds.has(normalizedPieceId)) {
      throw new InvalidLevelConfigError(
        `${context}.pieceId '${normalizedPieceId}' is placed more than once.`,
      );
    }
    if (
      typeof rotation !== 'number' ||
      !Number.isInteger(rotation) ||
      rotation < 0 ||
      rotation >= FIT_ROTATION_COUNT
    ) {
      throw new InvalidLevelConfigError(
        `${context}.rotation must be an integer from 0 to ${FIT_ROTATION_COUNT - 1}.`,
      );
    }

    placedPieceIds.add(normalizedPieceId);
    steps.push(
      Object.freeze({
        pieceId: normalizedPieceId,
        rotation,
        origin: Coord.fromUnknown(origin, `${context}.origin`),
      }),
    );
  }
  return Object.freeze(steps);
}

/**
 * `order` is ignored like any unknown field because `levelNumber` owns ordering.
 * `levelId` uniqueness spans levels, so persistence enforces it, not this parser.
 */
export class FitLevelConfig implements VariantLevelConfig {
  public readonly kind = 'hexa_fit' as const;
  public readonly figure: FitFigure;
  public readonly pieces: readonly FitPiece[];
  public readonly parMoves?: number;
  public readonly parSeconds?: number;
  public readonly levelId?: string;
  public readonly solution?: readonly FitSolutionStep[];

  private constructor(props: FitLevelConfigProps) {
    this.figure = Object.freeze({ cells: props.figure.cells });
    this.pieces = Object.freeze(props.pieces.map((p) => Object.freeze({ ...p })));
    this.parMoves = props.parMoves;
    this.parSeconds = props.parSeconds;
    this.levelId = props.levelId;
    this.solution = props.solution;
    Object.freeze(this);
  }

  public static fromRaw(raw: unknown): FitLevelConfig {
    if (!isPlainObject(raw)) {
      throw new InvalidLevelConfigError('Level config must be a JSON object.');
    }

    if (!isPlainObject(raw.figure)) {
      throw new InvalidLevelConfigError('Level config must contain a figure object.');
    }

    const figureCells = parseUniqueCoordList(raw.figure.cells, 'config.figure');

    if (!Array.isArray(raw.pieces) || raw.pieces.length === 0) {
      throw new InvalidLevelConfigError('config.pieces must be a non-empty array.');
    }

    const pieces: FitPiece[] = [];
    let pieceAreaSum = 0;
    for (let i = 0; i < raw.pieces.length; i += 1) {
      const rawPiece: unknown = raw.pieces[i];
      if (!isPlainObject(rawPiece)) {
        throw new InvalidLevelConfigError(`config.pieces[${i}] must be an object.`);
      }
      if (typeof rawPiece.pieceId !== 'string' || rawPiece.pieceId.trim().length === 0) {
        throw new InvalidLevelConfigError(
          `config.pieces[${i}].pieceId must be a non-empty string.`,
        );
      }
      const pieceCells = parseUniqueCoordList(rawPiece.cells, `config.pieces[${i}]`);
      pieceAreaSum += pieceCells.length;
      pieces.push({ pieceId: rawPiece.pieceId.trim(), cells: pieceCells });
    }

    const parMoves = parseOptionalPositiveInteger(raw.parMoves, 'parMoves');
    const parSeconds = parseOptionalPositiveInteger(raw.parSeconds, 'parSeconds');
    const levelId = parseOptionalLevelId(raw.levelId);
    const solution = parseOptionalSolution(raw.solution, pieces);

    if (pieceAreaSum !== figureCells.length) {
      throw new InvalidLevelAreaError(pieceAreaSum, figureCells.length);
    }

    return new FitLevelConfig({
      figure: { cells: figureCells },
      pieces,
      parMoves,
      parSeconds,
      levelId,
      solution,
    });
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
      ...(this.parSeconds !== undefined ? { parSeconds: this.parSeconds } : {}),
      ...(this.levelId !== undefined ? { levelId: this.levelId } : {}),
      ...(this.solution !== undefined
        ? {
            solution: this.solution.map((step) => ({
              pieceId: step.pieceId,
              rotation: step.rotation,
              origin: step.origin.toJSON(),
            })),
          }
        : {}),
    };
  }
}
