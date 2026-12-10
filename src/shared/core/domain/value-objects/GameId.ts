import { UnsupportedGameIdError } from '../errors/DomainError';

export const GAME_ID_SLUG_PATTERN = /^[a-z][a-z0-9_]{1,31}$/;

/**
 * Canonical game variant slug identifier (`RF-011`, `RF-012`, `RF-013`, `ADR-0003`, `ADR-0005`).
 * Validates slug syntax only (`^[a-z][a-z0-9_]{1,31}$`); `GameVariantRegistry` is the single
 * source of truth for which variants are active/supported (`P1-4`).
 */
export class GameId {
  public static readonly HEXA_LINES = new GameId('hexa_lines');
  public static readonly HEXA_FIT = new GameId('hexa_fit');
  public static readonly HEXA_MERGE = new GameId('hexa_merge');

  public readonly value: string;

  private constructor(value: string) {
    this.value = value;
    Object.freeze(this);
  }

  public static isValidSlug(raw: string): boolean {
    return GAME_ID_SLUG_PATTERN.test((raw ?? '').trim());
  }

  public static of(raw: string): GameId {
    const normalized = (raw ?? '').trim();
    if (!GAME_ID_SLUG_PATTERN.test(normalized)) {
      throw new UnsupportedGameIdError(raw ?? '');
    }
    return new GameId(normalized);
  }

  public equals(other: GameId): boolean {
    return this.value === other.value;
  }

  public toString(): string {
    return this.value;
  }
}
