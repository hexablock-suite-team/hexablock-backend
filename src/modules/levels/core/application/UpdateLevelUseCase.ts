import {
  ForbiddenRoleError,
  GameId,
  GameVariantRegistry,
  InvalidLevelConfigError,
  LevelNotFoundError,
  VariantLevelConfig,
} from '../../../../shared/core/domain';
import { IClock } from '../../../../shared/ports/out';
import { IUpdateLevelUseCase, LevelDefinitionSnapshot, UpdateLevelCommand } from '../../ports/in';
import { ILevelRepository } from '../../ports/out';
import { Difficulty, LevelDefinition } from '../domain';
import { toLevelDefinitionSnapshot } from './LevelSnapshotMapper';

/**
 * Updates an existing `LevelDefinition` and auto-increments `version` (`UC-019` Write).
 * Enforces `ADMIN` role, variant capability, and bounded-generic config parsing while
 * leaving existing player `LevelRecord`s untouched.
 */
export class UpdateLevelUseCase implements IUpdateLevelUseCase {
  constructor(
    private readonly levelRepository: ILevelRepository,
    private readonly variantRegistry: GameVariantRegistry,
    private readonly clock: IClock,
  ) {}

  public async execute(command: UpdateLevelCommand): Promise<LevelDefinitionSnapshot> {
    if (command.actorRole !== 'ADMIN') {
      throw new ForbiddenRoleError('Only ADMIN users may update levels.');
    }

    const gameId = GameId.of(command.gameId);
    const parser = this.variantRegistry.getRequiredLevelConfigParser(gameId);

    if (!Number.isInteger(command.levelNumber) || command.levelNumber < 1) {
      throw new InvalidLevelConfigError(
        `levelNumber must be an integer >= 1; received ${String(command.levelNumber)}.`,
      );
    }

    const difficulty = Difficulty.of(command.difficulty);

    const existing = await this.levelRepository.findByKey(gameId, command.levelNumber);
    if (!existing) {
      throw new LevelNotFoundError(gameId.value, command.levelNumber);
    }

    const parsedConfig = parser.parse(command.config);
    const updated: LevelDefinition<VariantLevelConfig> = existing.update(
      {
        difficulty,
        config: parsedConfig,
        updatedAt: this.clock.now(),
      },
      this.variantRegistry,
    );

    await this.levelRepository.save(updated);
    return toLevelDefinitionSnapshot(updated, parser);
  }
}
