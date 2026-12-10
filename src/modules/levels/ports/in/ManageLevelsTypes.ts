import { ActiveGameIdLiteral, UserRoleLiteral } from '../../../../shared/core/domain';
import { DifficultyLiteral } from '../../core/domain';

export interface LevelDefinitionSnapshot {
  readonly gameId: ActiveGameIdLiteral;
  readonly levelNumber: number;
  readonly difficulty: DifficultyLiteral;
  readonly version: number;
  readonly config: Record<string, unknown>;
}

export interface PublishLevelCommand {
  readonly actorUserId: string;
  readonly actorRole: UserRoleLiteral;
  readonly gameId: string;
  readonly levelNumber: number;
  readonly difficulty: string;
  readonly config: Record<string, unknown>;
}

export interface UpdateLevelCommand {
  readonly actorUserId: string;
  readonly actorRole: UserRoleLiteral;
  readonly gameId: string;
  readonly levelNumber: number;
  readonly difficulty: string;
  readonly config: Record<string, unknown>;
}
