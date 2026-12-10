import { UnsupportedGameIdError, UnsupportedVariantOperationError } from '../errors/DomainError';
import { GameId } from '../value-objects/GameId';

export const ACTIVE_GAME_IDS = ['hexa_lines', 'hexa_fit', 'hexa_merge'] as const;

export type ActiveGameIdLiteral = (typeof ACTIVE_GAME_IDS)[number] | (string & {});

export type GamePlayMode = 'ENDLESS' | 'LEVEL_BASED';

/**
 * Upper-bound contract for strongly-typed per-variant level configurations (`P0-4`, `P2-3`).
 */
export interface VariantLevelConfig {
  readonly kind: string;
}

/**
 * Bounded-generic parser/serializer port for variant-specific level configurations (`P0-4`, `P2-3`).
 */
export interface ILevelConfigParser<TConfig extends VariantLevelConfig = VariantLevelConfig> {
  parse(raw: unknown): TConfig;
  toJSON(config: TConfig): Record<string, unknown>;
}

export interface GameVariantDescriptor<TConfig extends VariantLevelConfig = VariantLevelConfig> {
  readonly gameId: GameId;
  readonly mode: GamePlayMode;
  readonly supportsLevels: boolean;
  readonly supportsPerLevelLeaderboard: boolean;
  readonly levelConfigParser?: ILevelConfigParser<TConfig>;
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
 * Acts as the single source of truth for supported variants and their capabilities.
 */
export class GameVariantRegistry {
  private readonly descriptorsByGameId: ReadonlyMap<
    string,
    GameVariantDescriptor<VariantLevelConfig>
  >;

  private constructor(descriptors: readonly GameVariantDescriptor<VariantLevelConfig>[]) {
    const map = new Map<string, GameVariantDescriptor<VariantLevelConfig>>();
    for (const descriptor of descriptors) {
      map.set(descriptor.gameId.value, Object.freeze({ ...descriptor }));
    }
    this.descriptorsByGameId = map;
    Object.freeze(this);
  }

  public static createDefault(): GameVariantRegistry {
    return new GameVariantRegistry(DEFAULT_DESCRIPTORS);
  }

  public withVariant<TConfig extends VariantLevelConfig = VariantLevelConfig>(
    descriptor: GameVariantDescriptor<TConfig>,
  ): GameVariantRegistry {
    const updated = new Map(this.descriptorsByGameId);
    updated.set(
      descriptor.gameId.value,
      Object.freeze({ ...descriptor }) as GameVariantDescriptor<VariantLevelConfig>,
    );
    return new GameVariantRegistry(Array.from(updated.values()));
  }

  public isSupported(gameId: GameId): boolean {
    return this.descriptorsByGameId.has(gameId.value);
  }

  public getDescriptor(gameId: GameId): GameVariantDescriptor<VariantLevelConfig> {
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

  public assertSupportsLevels(gameId: GameId): GameVariantDescriptor<VariantLevelConfig> {
    const descriptor = this.getDescriptor(gameId);
    if (!descriptor.supportsLevels) {
      throw new UnsupportedVariantOperationError(
        `Variant '${gameId.value}' does not support level definitions.`,
      );
    }
    return descriptor;
  }

  public getRequiredLevelConfigParser(gameId: GameId): ILevelConfigParser<VariantLevelConfig> {
    const descriptor = this.assertSupportsLevels(gameId);
    if (!descriptor.levelConfigParser) {
      throw new UnsupportedVariantOperationError(
        `Variant '${gameId.value}' has no registered levelConfigParser.`,
      );
    }
    return descriptor.levelConfigParser;
  }

  public listDescriptors(): readonly GameVariantDescriptor<VariantLevelConfig>[] {
    return Array.from(this.descriptorsByGameId.values());
  }

  public supportedGameIds(): readonly GameId[] {
    return this.listDescriptors().map((descriptor) => descriptor.gameId);
  }
}
