import { GameId, GameVariantRegistry } from '../../../../shared/core/domain';
import { IListLevelsUseCase, ListLevelsCommand, ListLevelsResult } from '../../ports/in';
import { ILevelRepository } from '../../ports/out';
import { toLevelDefinitionSnapshot } from './LevelSnapshotMapper';

/**
 * Queries the active level catalog for a level-based `GameVariant` (`UC-019` Read).
 * Returns levels ordered by `levelNumber ASC` along with a deterministic weak `ETag`
 * derived from `(gameId, count, maxVersion)`.
 */
export class ListLevelsUseCase implements IListLevelsUseCase {
  constructor(
    private readonly levelRepository: ILevelRepository,
    private readonly variantRegistry: GameVariantRegistry,
  ) {}

  public async execute(command: ListLevelsCommand): Promise<ListLevelsResult> {
    const gameId = GameId.of(command.gameId);
    const parser = this.variantRegistry.getRequiredLevelConfigParser(gameId);

    const levels = await this.levelRepository.findByGameIdOrdered(gameId);
    const maxVersion = levels.reduce((max, level) => Math.max(max, level.version.value), 0);
    const etag = `W/"levels-${gameId.value}-${levels.length}-${maxVersion}"`;

    return {
      gameId: gameId.value,
      levels: levels.map((level) => toLevelDefinitionSnapshot(level, parser)),
      etag,
    };
  }
}
