# ADR-0001: NestJS with PostgreSQL in production and SQLite for local development

- Status: partially superseded by [ADR-0005](0005-5-zone-modular-hexagonal-architecture.md) and [ADR-0006](0006-postgresql-16-only-and-typeorm-migrations.md) (4-layer layout replaced by 5-zone Modular Hexagonal Architecture; SQLite removed in favor of PostgreSQL 16 everywhere)
- Date: 2026-11-29
- Requirements: C-002, RF-010, RF-011, RF-012, RF-013, RF-014, RNF-02

## Context

The HexaBlock Suite backend must expose a REST API for authentication (JWT), player progress synchronization, global/per-level leaderboards, and remote level management across all active game variants (`hexa_lines`, `hexa_fit`, `hexa_merge`), while satisfying project constraint `C-002` (NestJS with PostgreSQL on the server and SQLite locally) and Clean Architecture (`RNF-02`).

## Decision

Build the backend in **TypeScript** on **NestJS**, keeping all framework, HTTP, and database drivers strictly inside `src/infrastructure/` and `src/adapters/`:

- **Local development & CI environment:** SQLite (file-based locally, in-memory `:memory:` or in-memory repository fakes for automated test suites) so developers and CI pipelines run with zero external database containers.
- **Production / Server deployment:** PostgreSQL configured via environment variables in `src/infrastructure/`.
- **Persistence seam:** Application use cases depend exclusively on repository ports (`IUserRepository`, `IProgressRepository`, `ILevelRepository`) declared in `src/application/ports/`.

## Considered Options

- **Require a running PostgreSQL container for all local development and tests** — rejected: violates `C-002` (SQLite locally) and slows down local onboarding and CI execution.
- **Couple use cases directly to TypeORM/Prisma repositories** — rejected: violates Clean Architecture (`RNF-02`) and prevents fast in-memory sociable unit tests.

## Consequences

- Any developer or CI runner can clone, build, and run all test suites immediately without Docker or an external PostgreSQL server.
- Repository adapters in `src/adapters/` / `src/infrastructure/` must avoid PostgreSQL-only SQL constructs unless abstracted behind the persistence driver.
