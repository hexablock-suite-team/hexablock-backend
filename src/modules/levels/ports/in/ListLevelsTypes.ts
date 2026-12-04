import { ActiveGameIdLiteral } from '../../../../shared/core/domain';
import { DifficultyLiteral } from '../../core/domain';

export interface ListLevelsCommand {
  readonly gameId: string;
}

export interface LevelSummary {
  readonly gameId: ActiveGameIdLiteral;
  readonly levelNumber: number;
  readonly difficulty: DifficultyLiteral;
  readonly version: number;
  readonly config: Record<string, unknown>;
}

export interface ListLevelsResult {
  readonly gameId: ActiveGameIdLiteral;
  readonly levels: readonly LevelSummary[];
  readonly etag: string;
}
