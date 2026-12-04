import { UnsupportedGameIdError, UnsupportedVariantOperationError } from '../errors/DomainError';
import { ActiveGameIdLiteral, GameId } from '../value-objects/GameId';

export type GamePlayMode = 'ENDLESS' | 'LEVEL_BASED';

export interface ILevelConfigValidator {
  validate(config: unknown): void;
}

export interface GameVariantDescriptor {
  readonly gameId: GameId;
  readonly mode: GamePlayMode;
  readonly supportsLevels: boolean;
  readonly supportsPerLevelLeaderboard: boolean;
  readonly levelConfigValidator?: ILevelConfigValidator;
}

const DEFAULT_DESCRIPTORS: readonly GameVariantDescriptor[] = [
  Object.freeze({
    gameId: GameId.HEXA_LINES,
    mode: 'ENDLESS' as const,
    supportsLevels: false,
    supportsPerLevelLeaderboard: false,
  }),
  Object.freeze({
    gameId: GameId.HEXA_FIT,
    mode: 'LEVEL_BASED' as const,
    supportsLevels: true,
    supportsPerLevelLeaderboard: true,
  }),
  Object.freeze({
    gameId: GameId.HEXA_MERGE,
    mode: 'ENDLESS' as const,
    supportsLevels: false,
    supportsPerLevelLeaderboard: false,
  }),
];

/**
 * Pure-domain Strategy & Policy Registry for active GameVariants (`ADR-0003`, `ADR-0005`).
 * Encapsulates variant capabilities (`ENDLESS` vs `LEVEL_BASED`) so core use cases and
 * controllers remain variant-agnostic.
 */
export class GameVariantRegistry {
  private readonly descriptorsByGameId: ReadonlyMap<ActiveGameIdLiteral, GameVariantDescriptor>;

  private constructor(descriptors: readonly GameVariantDescriptor[]) {
    const map = new Map<ActiveGameIdLiteral, GameVariantDescriptor>();
    for (const descriptor of descriptors) {
      map.set(descriptor.gameId.value, Object.freeze({ ...descriptor }));
    }
    this.descriptorsByGameId = map;
    Object.freeze(this);
  }

  public static createDefault(): GameVariantRegistry {
    return new GameVariantRegistry(DEFAULT_DESCRIPTORS);
  }

  public withVariant(descriptor: GameVariantDescriptor): GameVariantRegistry {
    const updated = new Map(this.descriptorsByGameId);
    updated.set(descriptor.gameId.value, Object.freeze({ ...descriptor }));
    return new GameVariantRegistry(Array.from(updated.values()));
  }

  public getDescriptor(gameId: GameId): GameVariantDescriptor {
    const descriptor = this.descriptorsByGameId.get(gameId.value);
    if (!descriptor) {
      throw new UnsupportedGameIdError(gameId.value);
    }
    return descriptor;
  }

  public isLevelBased(gameId: GameId): boolean {
    return this.getDescriptor(gameId).mode === 'LEVEL_BASED';
  }

  public isEndless(gameId: GameId): boolean {
    return this.getDescriptor(gameId).mode === 'ENDLESS';
  }

  public assertSupportsLevels(gameId: GameId): GameVariantDescriptor {
    const descriptor = this.getDescriptor(gameId);
    if (!descriptor.supportsLevels) {
      throw new UnsupportedVariantOperationError(
        `Variant '${gameId.value}' does not support level definitions.`,
      );
    }
    return descriptor;
  }

  public listDescriptors(): readonly GameVariantDescriptor[] {
    return Array.from(this.descriptorsByGameId.values());
  }

  public supportedGameIds(): readonly GameId[] {
    return this.listDescriptors().map((descriptor) => descriptor.gameId);
  }
}
