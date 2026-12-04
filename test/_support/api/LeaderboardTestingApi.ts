import { GetLeaderboardUseCase } from '../../../src/modules/progress/core/application';
import {
  GetLeaderboardQuery,
  GetLeaderboardResult,
  IGetLeaderboardUseCase,
  LeaderboardEntryResult,
} from '../../../src/modules/progress/ports/in';
import { ActiveGameIdLiteral, GameVariantRegistry } from '../../../src/shared/core/domain';
import { InMemoryLeaderboardQueryAdapter } from '../fakes/InMemoryLeaderboardQueryAdapter';
import { InMemoryPlayerProgressRepository } from '../fakes/InMemoryPlayerProgressRepository';
import { ProgressMother, ProgressMotherOverrides } from '../mothers/ProgressMother';
import { UserMother, UserMotherOverrides } from '../mothers/UserMother';

/**
 * Level-2 Testing API for `IGetLeaderboardUseCase` (`UC-017`) backed by
 * `InMemoryLeaderboardQueryAdapter` and `InMemoryPlayerProgressRepository` (`ADR-0007`).
 */
export class LeaderboardTestingApi {
  private readonly progressRepository = new InMemoryPlayerProgressRepository();
  private readonly queryAdapter = new InMemoryLeaderboardQueryAdapter(this.progressRepository);
  private readonly registry = GameVariantRegistry.createDefault();
  private readonly useCase: IGetLeaderboardUseCase;

  private lastResult: GetLeaderboardResult | null = null;
  private caughtErrors: Error[] = [];

  constructor() {
    this.useCase = new GetLeaderboardUseCase(this.queryAdapter, this.registry);
  }

  // --- GIVEN ---

  public givenUser(overrides: UserMotherOverrides = {}): this {
    this.queryAdapter.registerUser(UserMother.player(overrides));
    return this;
  }

  public givenEndlessProgress(overrides: ProgressMotherOverrides = {}): this {
    this.progressRepository.seed(ProgressMother.endless(overrides));
    return this;
  }

  public givenHexaFitProgress(overrides: ProgressMotherOverrides = {}): this {
    this.progressRepository.seed(ProgressMother.hexaFit(overrides));
    return this;
  }

  // --- WHEN ---

  public async whenQueryingLeaderboard(query: GetLeaderboardQuery): Promise<this> {
    try {
      this.lastResult = await this.useCase.execute(query);
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  // --- THEN ---

  public thenShouldReturnMetadata(expected: {
    gameId: ActiveGameIdLiteral;
    levelNumber: number | null;
    totalEntries: number;
  }): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastResult).not.toBeNull();
    expect(this.lastResult?.gameId).toBe(expected.gameId);
    expect(this.lastResult?.levelNumber).toBe(expected.levelNumber);
    expect(this.lastResult?.totalEntries).toBe(expected.totalEntries);
    return this;
  }

  public thenEntriesShouldBe(
    expected: ReadonlyArray<Pick<LeaderboardEntryResult, 'rank' | 'username' | 'score'>>,
  ): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastResult).not.toBeNull();
    const actual = this.lastResult?.entries.map((e) => ({
      rank: e.rank,
      username: e.username,
      score: e.score,
    }));
    expect(actual).toEqual(expected);
    return this;
  }

  public thenCurrentPlayerShouldBe(
    expected: Pick<LeaderboardEntryResult, 'rank' | 'username' | 'score'> | null,
  ): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastResult).not.toBeNull();
    if (expected === null) {
      expect(this.lastResult?.currentPlayer).toBeNull();
      return this;
    }
    expect(this.lastResult?.currentPlayer).toMatchObject(expected);
    return this;
  }

  public thenShouldFailWith(
    errorClass: new (...args: never[]) => Error,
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
