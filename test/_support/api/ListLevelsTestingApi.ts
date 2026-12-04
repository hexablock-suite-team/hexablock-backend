import { ListLevelsUseCase } from '../../../src/modules/levels/core/application';
import { createLevelsVariantRegistry } from '../../../src/modules/levels/core/domain';
import {
  IListLevelsUseCase,
  ListLevelsCommand,
  ListLevelsResult,
} from '../../../src/modules/levels/ports/in';
import { InMemoryLevelRepository } from '../fakes/InMemoryLevelRepository';
import {
  LevelDefinitionMother,
  LevelDefinitionMotherOverrides,
} from '../mothers/LevelDefinitionMother';

/**
 * Level-2 Testing API for Levels Driving Port (`IListLevelsUseCase`)
 * backed by `InMemoryLevelRepository` (`ADR-0007`).
 */
export class ListLevelsTestingApi {
  private readonly levelRepository = new InMemoryLevelRepository();
  private readonly variantRegistry = createLevelsVariantRegistry();
  private readonly listLevelsUseCase: IListLevelsUseCase;

  private lastResult: ListLevelsResult | null = null;
  private caughtErrors: Error[] = [];

  constructor() {
    this.listLevelsUseCase = new ListLevelsUseCase(this.levelRepository, this.variantRegistry);
  }

  // --- GIVEN ---

  public async givenSeededLevel(overrides: LevelDefinitionMotherOverrides = {}): Promise<this> {
    const level = LevelDefinitionMother.hexaFit(overrides);
    await this.levelRepository.save(level);
    return this;
  }

  // --- WHEN ---

  public async whenListingLevels(command: ListLevelsCommand): Promise<this> {
    try {
      this.lastResult = await this.listLevelsUseCase.execute(command);
    } catch (error) {
      this.caughtErrors.push(error as Error);
    }
    return this;
  }

  // --- THEN ---

  public thenShouldReturnOrderedLevelNumbers(expectedLevelNumbers: number[]): void {
    if (!this.lastResult) {
      throw new Error('Expected a ListLevelsResult, but none was captured.');
    }
    const actual = this.lastResult.levels.map((level) => level.levelNumber);
    expect(actual).toEqual(expectedLevelNumbers);
  }

  public thenEtagShouldBe(expectedEtag: string): void {
    if (!this.lastResult) {
      throw new Error('Expected a ListLevelsResult, but none was captured.');
    }
    expect(this.lastResult.etag).toBe(expectedEtag);
  }

  public thenLastResultShouldBe(expected: Partial<ListLevelsResult>): void {
    if (!this.lastResult) {
      throw new Error('Expected a ListLevelsResult, but none was captured.');
    }
    expect(this.lastResult).toMatchObject(expected);
  }

  public thenShouldHaveFailedWith(errorType: abstract new (...args: never[]) => Error): void {
    expect(this.caughtErrors.length).toBeGreaterThan(0);
    expect(this.caughtErrors[this.caughtErrors.length - 1]).toBeInstanceOf(errorType);
  }
}
