import {
  ForbiddenRoleError,
  GameId,
  GameVariantRegistry,
  InvalidLevelConfigError,
  LevelNotFoundError,
} from '../../../../shared/core/domain';
import { IClock } from '../../../../shared/ports/out';
import { Difficulty, LevelDefinitionSnapshot } from '../domain';
import { IUpdateLevelUseCase, UpdateLevelCommand } from '../../ports/in';
import { ILevelRepository } from '../../ports/out';

/**
 * Updates an existing `LevelDefinition` and auto-increments `version` (`UC-019` Write).
 * Enforces `ADMIN` role, variant capability, and structural config validation while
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
    const descriptor = this.variantRegistry.assertSupportsLevels(gameId);

    if (!Number.isInteger(command.levelNumber) || command.levelNumber < 1) {
      throw new InvalidLevelConfigError(
        `levelNumber must be an integer >= 1; received ${String(command.levelNumber)}.`,
      );
    }

    const difficulty = Difficulty.of(command.difficulty);
    descriptor.levelConfigValidator?.validate(command.config);

    const existing = await this.levelRepository.findByKey(gameId, command.levelNumber);
    if (!existing) {
      throw new LevelNotFoundError(gameId.value, command.levelNumber);
    }

    const updated = existing.update(
      {
        difficulty,
        config: command.config,
        updatedAt: this.clock.now(),
      },
      this.variantRegistry,
    );

    await this.levelRepository.save(updated);
    return updated.toSnapshot();
  }
}
