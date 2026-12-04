import {
  GetPlayerProgressUseCase,
  SyncProgressUseCase,
} from '../../../src/modules/progress/core/application';
import {
  GetPlayerProgressResult,
  IGetPlayerProgressUseCase,
  ISyncProgressUseCase,
  PlayerProgressResult,
  SyncProgressCommand,
} from '../../../src/modules/progress/ports/in';
import { ActiveGameIdLiteral, GameVariantRegistry } from '../../../src/shared/core/domain';
import { FixedClock } from '../fakes/FixedClock';
import { InMemoryPlayerProgressRepository } from '../fakes/InMemoryPlayerProgressRepository';
import { ProgressMother, ProgressMotherOverrides } from '../mothers/ProgressMother';

/**
 * Level-2 Testing API for Progress Driving Ports (`ISyncProgressUseCase`,
 * `IGetPlayerProgressUseCase`) backed by `InMemoryPlayerProgressRepository` (`ADR-0007`).
 */
export class ProgressTestingApi {
  public static readonly DEFAULT_USER_ID = ProgressMother.DEFAULT_USER_ID;
  private readonly repository = new InMemoryPlayerProgressRepository();
  private readonly registry = GameVariantRegistry.createDefault();
  private clock: FixedClock;

  private syncUseCase: ISyncProgressUseCase;
  private getUseCase: IGetPlayerProgressUseCase;

  private lastSynced: PlayerProgressResult | null = null;
  private lastHydrated: GetPlayerProgressResult | null = null;
  private caughtErrors: Error[] = [];

  constructor(
    timestamps: ReadonlyArray<number | string | Date> = [
      '2026-11-29T12:00:00.000Z',
      '2026-11-29T13:00:00.000Z',
    ],
  ) {
    this.clock = new FixedClock(timestamps);
    this.syncUseCase = new SyncProgressUseCase(this.repository, this.registry, this.clock);
    this.getUseCase = new GetPlayerProgressUseCase(this.repository, this.registry);
  }

  // --- GIVEN ---

  public givenEndlessProgress(overrides: ProgressMotherOverrides = {}): this {
    this.repository.seed(ProgressMother.endless(overrides));
    return this;
  }

  public givenHexaFitProgress(overrides: ProgressMotherOverrides = {}): this {
    this.repository.seed(ProgressMother.hexaFit(overrides));
    return this;
  }

  // --- WHEN ---

  public async whenSyncing(command: SyncProgressCommand): Promise<this> {
    try {
      this.lastSynced = await this.syncUseCase.execute(command);
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public async whenHydrating(userId: string, gameId?: string): Promise<this> {
    try {
      this.lastHydrated = await this.getUseCase.execute({ userId, gameId });
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  // --- THEN ---

  public thenSyncedProgressShouldHave(expected: {
    gameId: ActiveGameIdLiteral;
    bestScore: number;
    achievedAt?: string | null;
    levelCount?: number;
  }): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastSynced).not.toBeNull();
    expect(this.lastSynced?.gameId).toBe(expected.gameId);
    expect(this.lastSynced?.bestScore).toBe(expected.bestScore);
    if (expected.achievedAt !== undefined) {
      expect(this.lastSynced?.achievedAt).toBe(expected.achievedAt);
    }
    if (expected.levelCount !== undefined) {
      expect(this.lastSynced?.levelRecords).toHaveLength(expected.levelCount);
    }
    return this;
  }

  public thenSyncedLevelRecordShouldHave(
    levelNumber: number,
    expected: {
      stars: number;
      bestScore: number;
      fewestMoves: number | null;
      shortestTimeMs: number | null;
      achievedAt?: string | null;
    },
  ): this {
    const record = this.lastSynced?.levelRecords.find((r) => r.levelNumber === levelNumber);
    expect(record).toBeDefined();
    expect(record?.stars).toBe(expected.stars);
    expect(record?.bestScore).toBe(expected.bestScore);
    expect(record?.fewestMoves).toBe(expected.fewestMoves);
    expect(record?.shortestTimeMs).toBe(expected.shortestTimeMs);
    if (expected.achievedAt !== undefined) {
      expect(record?.achievedAt).toBe(expected.achievedAt);
    }
    return this;
  }

  public thenHydratedItemsShouldHaveVariants(
    expectedGameIds: readonly ActiveGameIdLiteral[],
  ): this {
    expect(this.caughtErrors).toHaveLength(0);
    expect(this.lastHydrated).not.toBeNull();
    expect(this.lastHydrated?.items.map((i) => i.gameId)).toEqual(expectedGameIds);
    return this;
  }

  public thenHydratedVariantShouldMatch(
    gameId: ActiveGameIdLiteral,
    expected: { bestScore: number; achievedAt: string | null; levelCount: number },
  ): this {
    const item = this.lastHydrated?.items.find((i) => i.gameId === gameId);
    expect(item).toBeDefined();
    expect(item?.bestScore).toBe(expected.bestScore);
    expect(item?.achievedAt).toBe(expected.achievedAt);
    expect(item?.levelRecords).toHaveLength(expected.levelCount);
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
