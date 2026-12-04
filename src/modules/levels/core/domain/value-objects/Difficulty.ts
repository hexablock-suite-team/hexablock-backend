import { InvalidLevelConfigError } from '../../../../../shared/core/domain';

export const DIFFICULTY_VALUES = ['EASY', 'MEDIUM', 'HARD'] as const;

export type DifficultyLiteral = (typeof DIFFICULTY_VALUES)[number];

/**
 * Validated level difficulty (`EASY | MEDIUM | HARD`).
 */
export class Difficulty {
  public static readonly EASY = new Difficulty('EASY');
  public static readonly MEDIUM = new Difficulty('MEDIUM');
  public static readonly HARD = new Difficulty('HARD');

  private static readonly SUPPORTED: ReadonlySet<string> = new Set<string>(DIFFICULTY_VALUES);

  public readonly value: DifficultyLiteral;

  private constructor(value: DifficultyLiteral) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(raw: string): Difficulty {
    const normalized = (raw ?? '').trim();
    if (!Difficulty.SUPPORTED.has(normalized)) {
      throw new InvalidLevelConfigError(
        `Invalid difficulty '${raw ?? ''}'. Expected one of: EASY, MEDIUM, HARD.`,
      );
    }
    return new Difficulty(normalized as DifficultyLiteral);
  }

  public equals(other: Difficulty): boolean {
    return this.value === other.value;
  }

  public toString(): string {
    return this.value;
  }
}
