import {
  ListLevelsUseCase,
  PublishLevelUseCase,
} from '../../../src/modules/levels/core/application';
import { LevelDefinitionSnapshot } from '../../../src/modules/levels/core/domain';
import {
  IListLevelsUseCase,
  IPublishLevelUseCase,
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
  ILevelConfigValidator,
  ValidationDomainError,
} from '../../../src/shared/core/domain';
import { FixedClock } from '../fakes/FixedClock';
import { InMemoryLeaderboardQueryAdapter } from '../fakes/InMemoryLeaderboardQueryAdapter';
import { InMemoryLevelRepository } from '../fakes/InMemoryLevelRepository';
import { InMemoryPlayerProgressRepository } from '../fakes/InMemoryPlayerProgressRepository';
import { UserMother } from '../mothers/UserMother';

/**
 * Custom level config validator for the synthetic 4th-variant OCP proof (`RNF-01`).
 */
class SyntheticCustomLevelValidator implements ILevelConfigValidator {
  public validate(config: unknown): void {
    if (!config || typeof config !== 'object') {
      throw new ValidationDomainError('Synthetic level config must be an object.');
    }
    const record = config as Record<string, unknown>;
    if (typeof record.gridRadius !== 'number' || record.gridRadius < 2) {
      throw new ValidationDomainError('Synthetic level config requires gridRadius >= 2.');
    }
  }
}

/**
 * Level-2 Testing API proving Open/Closed extensibility (`RNF-01`) by registering a synthetic
 * 4th `GameVariant` (`hexa_custom_test`) and exercising unmodified core use cases across
 * `progress` and `levels` bounded contexts.
 */
export class VariantExtensibilityTestingApi {
  private readonly progressRepository = new InMemoryPlayerProgressRepository();
  private readonly leaderboardQuery = new InMemoryLeaderboardQueryAdapter(this.progressRepository);
  private readonly levelRepository = new InMemoryLevelRepository();
  private readonly clock = new FixedClock([
    '2026-12-04T15:00:00.000Z',
    '2026-12-04T15:05:00.000Z',
    '2026-12-04T15:10:00.000Z',
  ]);

  private customGameId: GameId | null = null;
  private registry: GameVariantRegistry = GameVariantRegistry.createDefault();
  private syncUseCase!: ISyncProgressUseCase;
  private leaderboardUseCase!: IGetLeaderboardUseCase;
  private publishLevelUseCase!: IPublishLevelUseCase;
  private listLevelsUseCase!: IListLevelsUseCase;

  private lastSynced: PlayerProgressResult | null = null;
  private lastLeaderboard: GetLeaderboardResult | null = null;
  private lastPublishedLevel: LevelDefinitionSnapshot | null = null;
  private lastListedLevels: ListLevelsResult | null = null;
  private caughtErrors: Error[] = [];

  public givenSyntheticVariant(options: {
    rawGameId: string;
    mode: GamePlayMode;
    supportsLevels: boolean;
    supportsPerLevelLeaderboard: boolean;
  }): this {
    this.customGameId = GameId.registerSyntheticForTest(options.rawGameId);
    this.registry = GameVariantRegistry.createDefault().withVariant({
      gameId: this.customGameId,
      mode: options.mode,
      supportsLevels: options.supportsLevels,
      supportsPerLevelLeaderboard: options.supportsPerLevelLeaderboard,
      levelConfigValidator: options.supportsLevels
        ? new SyntheticCustomLevelValidator()
        : undefined,
    });

    this.syncUseCase = new SyncProgressUseCase(this.progressRepository, this.registry, this.clock);
    this.leaderboardUseCase = new GetLeaderboardUseCase(this.leaderboardQuery, this.registry);
    this.publishLevelUseCase = new PublishLevelUseCase(
      this.levelRepository,
      this.registry,
      this.clock,
    );
    this.listLevelsUseCase = new ListLevelsUseCase(this.levelRepository, this.registry);
    return this;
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

  public cleanup(): void {
    if (this.customGameId) {
      GameId.unregisterSyntheticForTest(this.customGameId.value);
      this.customGameId = null;
    }
  }
}
