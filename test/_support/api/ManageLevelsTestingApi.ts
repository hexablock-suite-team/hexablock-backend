import {
  PublishLevelUseCase,
  UpdateLevelUseCase,
} from '../../../src/modules/levels/core/application';
import { createLevelsVariantRegistry } from '../../../src/modules/levels/core/domain';
import {
  IPublishLevelUseCase,
  IUpdateLevelUseCase,
  LevelDefinitionSnapshot,
  PublishLevelCommand,
  UpdateLevelCommand,
} from '../../../src/modules/levels/ports/in';
import { decorateUseCase } from '../../../src/shared/core/application';
import { ActiveGameIdLiteral, GameId } from '../../../src/shared/core/domain';
import { IAuditPort, ILoggerPort, IMetricsPort } from '../../../src/shared/ports/out';
import { FixedClock } from '../fakes/FixedClock';
import { InMemoryLevelRepository } from '../fakes/InMemoryLevelRepository';
import {
  LevelDefinitionMother,
  LevelDefinitionMotherOverrides,
} from '../mothers/LevelDefinitionMother';

/**
 * Level-2 Testing API for Levels Write Driving Ports (`IPublishLevelUseCase`, `IUpdateLevelUseCase`)
 * wired through `decorateUseCase` with an observable `IAuditPort` spy (`ADR-0007`).
 */
export class ManageLevelsTestingApi {
  private readonly levelRepository = new InMemoryLevelRepository();
  private readonly variantRegistry = createLevelsVariantRegistry();
  private readonly clock = new FixedClock([new Date('2026-12-04T14:00:00.000Z').getTime()]);

  private readonly logger: ILoggerPort = {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  private readonly metrics: IMetricsPort = {
    recordSuccess: jest.fn(),
    recordFailure: jest.fn(),
  };

  private readonly audit: IAuditPort = {
    record: jest.fn(),
  };

  private readonly publishLevelUseCase: IPublishLevelUseCase;
  private readonly updateLevelUseCase: IUpdateLevelUseCase;

  private lastResult: LevelDefinitionSnapshot | null = null;
  private caughtErrors: Error[] = [];

  constructor() {
    this.publishLevelUseCase = decorateUseCase({
      name: 'PublishLevelUseCase',
      useCase: new PublishLevelUseCase(this.levelRepository, this.variantRegistry, this.clock),
      logger: this.logger,
      clock: this.clock,
      metrics: this.metrics,
      audit: this.audit,
    });

    this.updateLevelUseCase = decorateUseCase({
      name: 'UpdateLevelUseCase',
      useCase: new UpdateLevelUseCase(this.levelRepository, this.variantRegistry, this.clock),
      logger: this.logger,
      clock: this.clock,
      metrics: this.metrics,
      audit: this.audit,
    });
  }

  // --- GIVEN ---

  public async givenSeededLevel(overrides: LevelDefinitionMotherOverrides = {}): Promise<this> {
    const level = LevelDefinitionMother.hexaFit(overrides);
    await this.levelRepository.save(level);
    return this;
  }

  // --- WHEN ---

  public async whenPublishingLevel(command: PublishLevelCommand): Promise<this> {
    try {
      this.lastResult = await this.publishLevelUseCase.execute(command);
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  public async whenUpdatingLevel(command: UpdateLevelCommand): Promise<this> {
    try {
      this.lastResult = await this.updateLevelUseCase.execute(command);
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  // --- THEN ---

  public thenLastResultShouldMatch(expected: Partial<LevelDefinitionSnapshot>): void {
    if (!this.lastResult) {
      throw new Error('Expected a LevelDefinitionSnapshot, but none was captured.');
    }
    expect(this.lastResult).toMatchObject(expected);
  }

  public async thenStoredLevelShouldHaveVersion(
    gameId: ActiveGameIdLiteral,
    levelNumber: number,
    expectedVersion: number,
  ): Promise<void> {
    const stored = await this.levelRepository.findByKey(GameId.of(gameId), levelNumber);
    expect(stored).not.toBeNull();
    expect(stored!.version.value).toBe(expectedVersion);
  }

  public async thenLevelShouldNotExist(
    gameId: ActiveGameIdLiteral,
    levelNumber: number,
  ): Promise<void> {
    const stored = await this.levelRepository.findByKey(GameId.of(gameId), levelNumber);
    expect(stored).toBeNull();
  }

  public thenShouldHaveFailedWith(errorType: abstract new (...args: never[]) => Error): void {
    expect(this.caughtErrors.length).toBeGreaterThan(0);
    expect(this.caughtErrors[this.caughtErrors.length - 1]).toBeInstanceOf(errorType);
  }

  public thenAuditShouldHaveRecorded(expected: {
    readonly action: string;
    readonly outcome: 'SUCCESS' | 'FAILURE';
    readonly errorCode?: string;
  }): void {
    expect(this.audit.record).toHaveBeenCalledWith(expect.objectContaining(expected));
  }
}
