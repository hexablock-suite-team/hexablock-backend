import { UnsupportedGameIdError } from '../errors/DomainError';

export const ACTIVE_GAME_IDS = ['hexa_lines', 'hexa_fit', 'hexa_merge'] as const;

export type ActiveGameIdLiteral = (typeof ACTIVE_GAME_IDS)[number];

/**
 * Canonical game variant identifier (`RF-011`, `RF-012`, `RF-013`, `ADR-0003`, `ADR-0005`).
 * Pure TypeScript immutable Value Object (`ADR-0002`).
 */
export class GameId {
  public static readonly HEXA_LINES = new GameId('hexa_lines');
  public static readonly HEXA_FIT = new GameId('hexa_fit');
  public static readonly HEXA_MERGE = new GameId('hexa_merge');

  private static readonly SUPPORTED: ReadonlySet<string> = new Set<string>(ACTIVE_GAME_IDS);

  public readonly value: ActiveGameIdLiteral;

  private constructor(value: ActiveGameIdLiteral) {
    this.value = value;
    Object.freeze(this);
  }

  public static of(raw: string): GameId {
    const normalized = (raw ?? '').trim();
    if (!GameId.SUPPORTED.has(normalized)) {
      throw new UnsupportedGameIdError(raw ?? '');
    }
    return new GameId(normalized as ActiveGameIdLiteral);
  }

  public static isSupported(raw: string): boolean {
    return GameId.SUPPORTED.has((raw ?? '').trim());
  }

  public static supportedValues(): readonly ActiveGameIdLiteral[] {
    return ACTIVE_GAME_IDS;
  }

  public equals(other: GameId): boolean {
    return this.value === other.value;
  }

  public toString(): string {
    return this.value;
  }
}
