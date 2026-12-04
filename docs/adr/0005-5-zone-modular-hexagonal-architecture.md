# ADR-0005: 5-Zone Modular Hexagonal Architecture across bounded contexts

- Status: accepted
- Date: 2026-12-03
- Supersedes: 4-layer directory layout clauses of [ADR-0001](0001-backend-stack-nestjs-db.md) and [ADR-0002](0002-domain-purity-typescript.md)
- Requirements: RF-010, RF-011, RF-012, RF-013, RF-014, RF-015, RNF-01, RNF-02, RNF-03, RNF-08, C-003

## Context

The initial authentication skeleton organized the repository into four horizontal layers (`src/domain`, `src/application`, `src/adapters`, `src/infrastructure`). As the backend expands to serve **PlayerAccount** identity (`UC-012`–`UC-014`), monotonic **Progress** and **LeaderboardEntry** projections (`UC-016`, `UC-017`), and **LevelDefinition** management (`UC-019`), horizontal folders allow unrelated aggregates and adapters to entangle across domains and blur the distinction between Primary (driving) and Secondary (driven) ports and adapters.

## Decision

Partition `src/` into explicit bounded contexts (`src/shared/` and `src/modules/{identity,progress,levels}/`), each structured into **five hexagonal zones** plus a composition root (`*.module.ts`):

1. **Zone 1 — Core Domain (`core/domain/`):** Pure TypeScript tactical DDD Aggregates, Entities, Value Objects, `DomainError` subclasses, and `GameVariantRegistry`. Zero imports from `@nestjs/*`, ORMs, Node I/O, or outer zones; zero `Math.random()`, `Date.now()`, or no-arg `new Date()`.
2. **Zone 2 — Driving & Driven Ports (`ports/in/` and `ports/out/`):** Pure TypeScript interfaces and DI tokens. Every named Driving Port extends `IUseCase<TCommand, TResult>`.
3. **Zone 3 — Core Application (`core/application/`):** Pure TypeScript use-case implementations and library-free AOP decorators (`ErrorHandlingUseCaseDecorator`, `LoggingUseCaseDecorator`, `MetricsUseCaseDecorator`, `AuditUseCaseDecorator`).
4. **Zone 4 — Primary / Driving Adapters (`infrastructure/in/`):** REST controllers, HTTP request/response DTOs (`class-validator` / `@nestjs/swagger`), guards (`JwtAuthGuard`, `RolesGuard`), and `DomainExceptionFilter`. Controllers depend strictly on `ports/in/`, never on concrete `core/application/` classes or `infrastructure/out/`.
5. **Zone 5 — Secondary / Driven Adapters (`infrastructure/out/`):** PostgreSQL TypeORM `*OrmEntity` + `*Mapper` + `Postgres*Repository` / query adapters, `BcryptPasswordHasher`, `JwtTokenAdapter`, clock, UUID, metrics, audit, migrations, and seeders.

**Cross-module isolation rules:**

- Bounded contexts under `src/modules/*` never import another feature module's `core/` or `infrastructure/`.
- Leaderboard `username` display is resolved inside `progress/infrastructure/out/` via a read-only SQL `JOIN` against `users` behind `ILeaderboardQueryPort`.
- Administrative level authorization is enforced both at the HTTP edge (`RolesGuard`) and inside `levels` use cases via `actorRole` carried from verified JWT claims.
- `Progress` synchronization validates `LevelRecord` invariants autonomously without querying `levels` or adding a foreign key to `levels`.

## Considered Options

- **Keep horizontal 4-layer folders (`src/{domain,application,adapters,infrastructure}`)** — rejected: mixes identity, progress, and level concerns in flat directories and fails to separate driving (`in`) from driven (`out`) ports and adapters.
- **Allow cross-module repository imports (`progress` importing `IUserRepository` from `identity`)** — rejected: couples bounded contexts in `core/application/` when only a read-model SQL projection or verified JWT claim is needed.

## Consequences

- Each bounded context encapsulates its own domain invariants, ports, and persistence adapters while sharing `GameId`, `GameVariantRegistry`, base `DomainError` catalog, AOP decorators, and HTTP security guards from `src/shared/`.
- `python3 tool/check_architecture.py` enforces the 6-row 5-zone import matrix and cross-module isolation on every commit and CI run.

