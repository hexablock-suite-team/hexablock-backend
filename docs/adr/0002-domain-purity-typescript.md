# ADR-0002: Domain layer is pure TypeScript with zero framework or ORM imports

- Status: accepted (directory paths superseded by [ADR-0005](0005-5-zone-modular-hexagonal-architecture.md): `core/domain/` and `core/application/` across bounded contexts)
- Date: 2026-11-29
- Requirements: RNF-01, RNF-02, RNF-03, C-003

## Context

In NestJS codebases it is common to decorate domain classes directly with `@Injectable()`, `@Entity()`, `@Column()`, `@ApiProperty()`, and `class-validator` decorators. Doing so couples core business invariants (`BR-G3` monotonic progress merge, `BR-G4` leaderboard derivation and tie-breaking, and `RF-013` level geometry validation) to NestJS, Swagger, and the ORM.

## Decision

Everything under `src/domain/**` must be **pure TypeScript**:

- It may import only the TypeScript standard library and other files inside `src/domain/`.
- It must not import `@nestjs/*`, `typeorm`, `prisma`, `@prisma/*`, `pg`, `sqlite3`, `better-sqlite3`, `express`, `class-validator`, `class-transformer`, `rxjs`, or any outer layer (`src/application`, `src/adapters`, `src/infrastructure`).
- Time and randomness must enter via injected ports/parameters (no raw `Date.now()`, `new Date()`, or `Math.random()` inside `src/domain/`).

Similarly, `src/application/**` may import only `src/domain/**` and `src/application/**` (no `@nestjs/*`, Express, or ORM packages).

## Considered Options

- **Allow `@nestjs/common` and `class-validator` decorators in `src/domain/`** — rejected: leaks HTTP and DI framework details into domain entities and violates `RNF-02`.
- **Allow ORM entity decorators in `src/domain/`** — rejected: forces mutable no-arg constructors on immutable domain value objects and couples business rules to database column mappings.

## Consequences

- Domain entities and value objects remain immutable and testable in milliseconds with zero NestJS `TestingModule` bootstrap.
- Every persistence model and HTTP payload requires an explicit DTO/Record and Mapper in `src/adapters/`.
- Enforcement: `python3 tool/check_architecture.py` runs in CI on every push and pull request.
