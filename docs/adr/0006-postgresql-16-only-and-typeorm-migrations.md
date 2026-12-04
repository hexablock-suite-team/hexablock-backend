# ADR-0006: PostgreSQL 16 only in backend with explicit TypeORM migrations

- Status: accepted
- Date: 2026-12-03
- Supersedes: SQLite local/test database clauses of [ADR-0001](0001-backend-stack-nestjs-db.md) and [ADR-0004](0004-testing-strategy.md)
- Requirements: C-002, RF-010, RF-011, RF-012, RF-013, RNF-06, RNF-10, RNF-12

## Context

Project constraint `C-002` specifies Flutter + SQLite for offline local storage on the mobile client (`hexablock-game`) and NestJS + PostgreSQL on the backend server (`hexablock-backend`). Maintaining a dual SQLite/PostgreSQL driver setup inside the backend introduced SQL dialect divergence around `UUID` primary keys, `TIMESTAMPTZ` precision, `JSONB` level configurations, functional `LOWER(...)` unique indexes, and transactional `SELECT ... FOR UPDATE` row-level locks required to serialize concurrent **Progress** synchronization safely.

## Decision

Standardize the backend repository exclusively on **PostgreSQL 16** with **TypeORM** (`pg` driver):

- Remove `sqlite3` and all SQLite driver/fallback configuration from `hexablock-backend` (SQLite lives solely in the Flutter client repository).
- Set `synchronize: false` in all environments (`development`, `test`, `production`) and manage schema evolution strictly through explicit TypeORM migrations (`src/shared/infrastructure/out/persistence/migrations/`).
- Keep ORM annotations isolated to `*OrmEntity` classes in `infrastructure/out/` paired with explicit `*Mapper` (`toDomain` / `toPersistence`) classes so `core/domain/` remains 100% pure TypeScript.
- Provide `docker-compose.yml` (`postgres:16-alpine`) for local development, a `postgres:16-alpine` service container in GitHub Actions CI, and an automatic PostgreSQL 16 test harness so `test/integration/` and `test/contracts/` execute against real PostgreSQL 16.

## Considered Options

- **Keep SQLite `:memory:` for backend integration tests and PostgreSQL in production** — rejected: hides PostgreSQL constraint codes (`23505`, `23503`), `JSONB` semantics, `TIMESTAMPTZ` ordering, and `SELECT ... FOR UPDATE` locking behavior until production.
- **Enable TypeORM `synchronize: true` in development and test environments** — rejected: bypasses migration verification and cannot express functional `LOWER(...)` unique indexes or custom check/composite constraints deterministically.

## Consequences

- `test/domain/` and `test/application/` remain millisecond-fast in pure TypeScript using hand-written `InMemory*` fakes with zero database I/O.
- `test/integration/` and `test/contracts/` verify real PostgreSQL 16 migrations, SQL constraints, case-insensitive uniqueness, tie-breaker indexes, and row-level concurrency locks in both local runs and CI.

