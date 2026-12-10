import {
  DuplicateLevelNumberError,
  ForbiddenRoleError,
  GameId,
  GameVariantRegistry,
  VariantLevelConfig,
} from '../../../../shared/core/domain';
import { IClock } from '../../../../shared/ports/out';
import { IPublishLevelUseCase, LevelDefinitionSnapshot, PublishLevelCommand } from '../../ports/in';
import { ILevelRepository } from '../../ports/out';
import { Difficulty, LevelDefinition, LevelVersion } from '../domain';
import { toLevelDefinitionSnapshot } from './LevelSnapshotMapper';

/**
 * Publishes a new `LevelDefinition` at `version = 1` for a level-based `GameVariant` (`UC-019` Write).
 * Enforces `ADMIN` role, variant capability, and bounded-generic config parsing before persisting.
 */
export class PublishLevelUseCase implements IPublishLevelUseCase {
  constructor(
    private readonly levelRepository: ILevelRepository,
    private readonly variantRegistry: GameVariantRegistry,
    private readonly clock: IClock,
  ) {}

  public async execute(command: PublishLevelCommand): Promise<LevelDefinitionSnapshot> {
    if (command.actorRole !== 'ADMIN') {
      throw new ForbiddenRoleError('Only ADMIN users may publish levels.');
    }

    const gameId = GameId.of(command.gameId);
    const parser = this.variantRegistry.getRequiredLevelConfigParser(gameId);
    const difficulty = Difficulty.of(command.difficulty);
    const parsedConfig = parser.parse(command.config);

    const level: LevelDefinition<VariantLevelConfig> = LevelDefinition.create(
      {
        gameId,
        levelNumber: command.levelNumber,
        difficulty,
        version: LevelVersion.initial(),
        config: parsedConfig,
        updatedAt: this.clock.now(),
      },
      this.variantRegistry,
    );

    const created = await this.levelRepository.saveIfNotExists(level);
    if (!created) {
      throw new DuplicateLevelNumberError(gameId.value, command.levelNumber);
    }

    return toLevelDefinitionSnapshot(level, parser);
  }
}
