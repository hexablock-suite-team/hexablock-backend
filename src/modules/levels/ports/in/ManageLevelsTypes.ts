import { UserRoleLiteral } from '../../../../shared/core/domain';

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
