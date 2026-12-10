import {
  ListLevelsUseCase,
  PublishLevelUseCase,
  UpdateLevelUseCase,
} from '../../../src/modules/levels/core/application';
import {
  IListLevelsUseCase,
  IPublishLevelUseCase,
  IUpdateLevelUseCase,
  LevelDefinitionSnapshot,
  ListLevelsResult,
} from '../../../src/modules/levels/ports/in';
import {
  GetLeaderboardUseCase,
  SyncProgressUseCase,
} from '../../../src/modules/progress/core/application';
import {
  GetLeaderboardResult,
  IGetLeaderboardUseCase,
  ISyncProgressUseCase,
  PlayerProgressResult,
  SyncProgressCommand,
} from '../../../src/modules/progress/ports/in';
import {
  GameId,
  GamePlayMode,
  GameVariantRegistry,
  ILevelConfigParser,
  ValidationDomainError,
  VariantLevelConfig,
} from '../../../src/shared/core/domain';
import { FixedClock } from '../fakes/FixedClock';
import { InMemoryLeaderboardQueryAdapter } from '../fakes/InMemoryLeaderboardQueryAdapter';
import { InMemoryLevelRepository } from '../fakes/InMemoryLevelRepository';
import { InMemoryPlayerProgressRepository } from '../fakes/InMemoryPlayerProgressRepository';
import { UserMother } from '../mothers/UserMother';

export interface FakeSortConfig extends VariantLevelConfig {
  readonly kind: 'fake_sort';
  readonly tubeCount: number;
  readonly colorCount: number;
}

export class FakeSortLevelConfigParser implements ILevelConfigParser<FakeSortConfig> {
  public parse(raw: unknown): FakeSortConfig {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new ValidationDomainError('FakeSort level config must be an object.');
    }
    const record = raw as Record<string, unknown>;
    if (
      typeof record.tubeCount !== 'number' ||
      !Number.isInteger(record.tubeCount) ||
      record.tubeCount < 3
    ) {
      throw new ValidationDomainError('FakeSort level config requires integer tubeCount >= 3.');
    }
    if (
      typeof record.colorCount !== 'number' ||
      !Number.isInteger(record.colorCount) ||
      record.colorCount < 2 ||
      record.colorCount >= record.tubeCount
    ) {
      throw new ValidationDomainError(
        'FakeSort level config requires integer colorCount between 2 and tubeCount - 1.',
      );
    }
    return Object.freeze({
      kind: 'fake_sort' as const,
      tubeCount: record.tubeCount,
      colorCount: record.colorCount,
    });
  }

  public toJSON(config: FakeSortConfig): Record<string, unknown> {
    return {
      tubeCount: config.tubeCount,
      colorCount: config.colorCount,
    };
  }
}

export interface SyntheticGridConfig extends VariantLevelConfig {
  readonly kind: 'hexa_custom_test';
  readonly gridRadius: number;
  readonly targetScore?: number;
}

class SyntheticCustomLevelConfigParser implements ILevelConfigParser<SyntheticGridConfig> {
  public parse(raw: unknown): SyntheticGridConfig {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      throw new ValidationDomainError('Synthetic level config must be an object.');
    }
    const record = raw as Record<string, unknown>;
    if (typeof record.gridRadius !== 'number' || record.gridRadius < 2) {
      throw new ValidationDomainError('Synthetic level config requires gridRadius >= 2.');
    }
    const targetScore = typeof record.targetScore === 'number' ? record.targetScore : undefined;
    return Object.freeze({
      kind: 'hexa_custom_test' as const,
      gridRadius: record.gridRadius,
      ...(targetScore !== undefined ? { targetScore } : {}),
    });
  }

  public toJSON(config: SyntheticGridConfig): Record<string, unknown> {
    return {
      gridRadius: config.gridRadius,
      ...(config.targetScore !== undefined ? { targetScore: config.targetScore } : {}),
    };
  }
}

/**
 * Level-2 Testing API proving Open/Closed extensibility (`RNF-01`, `P0-4`, `P1-4`, `P2-3`)
 * by registering synthetic 4th `GameVariant`s directly in `GameVariantRegistry` without
 * modifying `GameId` or any core use case.
 */
export class VariantExtensibilityTestingApi {
  private readonly progressRepository = new InMemoryPlayerProgressRepository();
  private readonly leaderboardQuery = new InMemoryLeaderboardQueryAdapter(this.progressRepository);
  private readonly levelRepository = new InMemoryLevelRepository();
  private readonly clock = new FixedClock([
    '2026-12-04T15:00:00.000Z',
    '2026-12-04T15:05:00.000Z',
    '2026-12-04T15:10:00.000Z',
    '2026-12-04T15:15:00.000Z',
  ]);

  private customGameId: GameId | null = null;
  private registry: GameVariantRegistry = GameVariantRegistry.createDefault();
  private syncUseCase!: ISyncProgressUseCase;
  private leaderboardUseCase!: IGetLeaderboardUseCase;
  private publishLevelUseCase!: IPublishLevelUseCase;
  private updateLevelUseCase!: IUpdateLevelUseCase;
  private listLevelsUseCase!: IListLevelsUseCase;

  private lastSynced: PlayerProgressResult | null = null;
  private lastLeaderboard: GetLeaderboardResult | null = null;
  private lastPublishedLevel: LevelDefinitionSnapshot | null = null;
  private lastUpdatedLevel: LevelDefinitionSnapshot | null = null;
  private lastListedLevels: ListLevelsResult | null = null;
  private caughtErrors: Error[] = [];

  public givenSyntheticVariant<TConfig extends VariantLevelConfig = SyntheticGridConfig>(options: {
    rawGameId: string;
    mode: GamePlayMode;
    supportsLevels: boolean;
    supportsPerLevelLeaderboard: boolean;
    levelConfigParser?: ILevelConfigParser<TConfig>;
  }): this {
    this.customGameId = GameId.of(options.rawGameId);
    const parser =
      options.levelConfigParser ??
      (options.supportsLevels
        ? (new SyntheticCustomLevelConfigParser() as unknown as ILevelConfigParser<TConfig>)
        : undefined);

    this.registry = GameVariantRegistry.createDefault().withVariant<TConfig>({
      gameId: this.customGameId,
      mode: options.mode,
      supportsLevels: options.supportsLevels,
      supportsPerLevelLeaderboard: options.supportsPerLevelLeaderboard,
      levelConfigParser: parser,
    });

    this.syncUseCase = new SyncProgressUseCase(this.progressRepository, this.registry, this.clock);
    this.leaderboardUseCase = new GetLeaderboardUseCase(this.leaderboardQuery, this.registry);
    this.publishLevelUseCase = new PublishLevelUseCase(
      this.levelRepository,
      this.registry,
      this.clock,
    );
    this.updateLevelUseCase = new UpdateLevelUseCase(
      this.levelRepository,
      this.registry,
      this.clock,
    );
    this.listLevelsUseCase = new ListLevelsUseCase(this.levelRepository, this.registry);
    return this;
  }

  public givenFakeSortVariant(): this {
    return this.givenSyntheticVariant<FakeSortConfig>({
      rawGameId: 'fake_sort',
      mode: 'LEVEL_BASED',
      supportsLevels: true,
      supportsPerLevelLeaderboard: true,
      levelConfigParser: new FakeSortLevelConfigParser(),
    });
  }

  public givenPlayer(id: string, username: string, email: string): this {
    this.leaderboardQuery.registerUser(UserMother.player({ id, username, email }));
    return this;
  }

  public async whenPublishingLevel(
    levelNumber: number,
    config: Record<string, unknown>,
  ): Promise<this> {
    try {
      this.lastPublishedLevel = await this.publishLevelUseCase.execute({
        actorUserId: '00000000-0000-4000-8000-000000000099',
        actorRole: 'ADMIN',
        gameId: this.customGameId!.value,
        levelNumber,
        difficulty: 'MEDIUM',
        config,
      });
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public async whenUpdatingLevel(
    levelNumber: number,
    difficulty: string,
    config: Record<string, unknown>,
  ): Promise<this> {
    try {
      this.lastUpdatedLevel = await this.updateLevelUseCase.execute({
        actorUserId: '00000000-0000-4000-8000-000000000099',
        actorRole: 'ADMIN',
        gameId: this.customGameId!.value,
        levelNumber,
        difficulty,
        config,
      });
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public async whenListingLevels(): Promise<this> {
    try {
      this.lastListedLevels = await this.listLevelsUseCase.execute({
        gameId: this.customGameId!.value,
      });
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public async whenSyncingProgress(command: Omit<SyncProgressCommand, 'gameId'>): Promise<this> {
    try {
      this.lastSynced = await this.syncUseCase.execute({
        ...command,
        gameId: this.customGameId!.value,
      });
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public async whenQueryingLeaderboard(callerUserId: string, levelNumber?: number): Promise<this> {
    try {
      this.lastLeaderboard = await this.leaderboardUseCase.execute({
        callerUserId,
        gameId: this.customGameId!.value,
        levelNumber,
      });
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public thenPublishedLevelShouldHaveVersion(expectedVersion: number): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastPublishedLevel).not.toBeNull();
    expect(this.lastPublishedLevel?.gameId).toBe(this.customGameId?.value);
    expect(this.lastPublishedLevel?.version).toBe(expectedVersion);
    return this;
  }

  public thenUpdatedLevelShouldMatch(expected: Partial<LevelDefinitionSnapshot>): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastUpdatedLevel).not.toBeNull();
    expect(this.lastUpdatedLevel).toMatchObject(expected);
    return this;
  }

  public async thenStoredLevelShouldHaveTypedConfig<TConfig extends VariantLevelConfig>(
    levelNumber: number,
    expectedDomainConfig: TConfig,
  ): Promise<this> {
    const stored = await this.levelRepository.findByKey(this.customGameId!, levelNumber);
    expect(stored).not.toBeNull();
    expect(stored!.config).toEqual(expectedDomainConfig);
    return this;
  }

  public thenListedLevelsShouldHaveCountAndEtag(count: number, expectedEtag: string): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastListedLevels?.levels).toHaveLength(count);
    expect(this.lastListedLevels?.etag).toBe(expectedEtag);
    return this;
  }

  public thenSyncedProgressShouldHaveBestScore(expectedBestScore: number): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastSynced?.gameId).toBe(this.customGameId?.value);
    expect(this.lastSynced?.bestScore).toBe(expectedBestScore);
    return this;
  }

  public thenLeaderboardShouldRank(
    expected: ReadonlyArray<{ rank: number; username: string; score: number }>,
  ): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastLeaderboard?.gameId).toBe(this.customGameId?.value);
    const actual = this.lastLeaderboard?.entries.map((entry) => ({
      rank: entry.rank,
      username: entry.username,
      score: entry.score,
    }));
    expect(actual).toEqual(expected);
    return this;
  }

  public thenShouldFailWith(
    errorClass: abstract new (...args: never[]) => Error,
    expectedCode?: string,
  ): this {
    expect(this.caughtErrors.length).toBeGreaterThanOrEqual(1);
    const lastError = this.caughtErrors[this.caughtErrors.length - 1];
    expect(lastError).toBeInstanceOf(errorClass);
    if (expectedCode) {
      expect((lastError as { code?: string }).code).toBe(expectedCode);
    }
    return this;
  }
}
