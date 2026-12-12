import { DifficultyLiteral, FitLevelConfigLiteral } from '../../core/domain';
import { ClientCoord, ClientFitLevelSpec } from './HexaFitLevelsData';

/** A client-format level translated into the backend's generic level envelope. */
export interface ConvertedFitLevel {
  readonly levelNumber: number;
  readonly difficulty: DifficultyLiteral;
  readonly config: FitLevelConfigLiteral;
}

const LAST_EASY_LEVEL = 5;
const LAST_MEDIUM_LEVEL = 10;

function toCoord([q, r]: ClientCoord): { q: number; r: number } {
  return { q, r };
}

function pieceIdForIndex(index: number): string {
  return `p${index + 1}`;
}

/** The client file has no difficulty: 1–5 `EASY`, 6–10 `MEDIUM`, 11+ `HARD`. */
export function difficultyForLevelNumber(levelNumber: number): DifficultyLiteral {
  if (levelNumber <= LAST_EASY_LEVEL) {
    return 'EASY';
  }
  if (levelNumber <= LAST_MEDIUM_LEVEL) {
    return 'MEDIUM';
  }
  return 'HARD';
}

/** Client pieces have no ids, so `pieces[i]` becomes `p{i+1}` and solution indexes follow it. */
export function convertClientFitLevel(spec: ClientFitLevelSpec): ConvertedFitLevel {
  return {
    levelNumber: spec.order,
    difficulty: difficultyForLevelNumber(spec.order),
    config: {
      figure: { cells: spec.shape.map(toCoord) },
      pieces: spec.pieces.map((cells, index) => ({
        pieceId: pieceIdForIndex(index),
        cells: cells.map(toCoord),
      })),
      parMoves: spec.par.moves,
      parSeconds: spec.par.seconds,
      levelId: spec.levelId,
      solution: spec.solution.map((step) => ({
        pieceId: pieceIdForIndex(step.piece),
        rotation: step.rotation,
        origin: toCoord(step.origin),
      })),
    },
  };
}
