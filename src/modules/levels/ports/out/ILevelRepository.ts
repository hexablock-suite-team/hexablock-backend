import { GameId } from '../../../../shared/core/domain';
import { LevelDefinition } from '../../core/domain';

export const LEVEL_REPOSITORY_PORT = Symbol('LEVEL_REPOSITORY_PORT');

export interface ILevelRepository {
  findByGameIdOrdered(gameId: GameId): Promise<LevelDefinition[]>;
  findByKey(gameId: GameId, levelNumber: number): Promise<LevelDefinition | null>;
  save(level: LevelDefinition): Promise<void>;
  saveIfNotExists(level: LevelDefinition): Promise<boolean>;
}
