import { InvalidLevelConfigError } from '../../../../../shared/core/domain';

export interface CoordLiteral {
  readonly q: number;
  readonly r: number;
}

/**
 * Immutable axial hex coordinate `(q, r)` (`GLOSSARY.md` §Board & Geometry).
 */
export class Coord {
  public readonly q: number;
  public readonly r: number;

  private constructor(q: number, r: number) {
    this.q = q;
    this.r = r;
    Object.freeze(this);
  }

  public static of(q: number, r: number): Coord {
    if (!Number.isInteger(q) || !Number.isInteger(r)) {
      throw new InvalidLevelConfigError(
        `Axial coordinate (q, r) must consist of finite integers; received (${String(q)}, ${String(r)}).`,
      );
    }
    return new Coord(q, r);
  }

  public static fromUnknown(raw: unknown, context: string): Coord {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      throw new InvalidLevelConfigError(`${context} must be an object with integer { q, r }.`);
    }
    const candidate = raw as { q?: unknown; r?: unknown };
    if (typeof candidate.q !== 'number' || typeof candidate.r !== 'number') {
      throw new InvalidLevelConfigError(`${context} must contain numeric integer { q, r } fields.`);
    }
    return Coord.of(candidate.q, candidate.r);
  }

  public key(): string {
    return `${this.q},${this.r}`;
  }

  public equals(other: Coord): boolean {
    return this.q === other.q && this.r === other.r;
  }

  public toJSON(): CoordLiteral {
    return { q: this.q, r: this.r };
  }
}
