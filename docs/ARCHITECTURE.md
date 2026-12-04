# HexaBlock Suite Architecture — Backend (NestJS / TypeScript / PostgreSQL 16)

## 1. Architectural Overview

The HexaBlock Suite backend is a variant-agnostic REST API built with **NestJS**, **TypeScript**, and **PostgreSQL 16** following a **5-Zone Modular Hexagonal Architecture (Ports & Adapters)** ([ADR-0005](adr/0005-5-zone-modular-hexagonal-architecture.md), [ADR-0006](adr/0006-postgresql-16-only-and-typeorm-migrations.md), [ADR-0007](adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md)). It serves all three active **GameVariant**s (`hexa_lines`, `hexa_fit`, `hexa_merge`) across four bounded-context modules:

- **`src/shared/`** — Cross-cutting kernel: `GameId`, `UserId`, `UserRole`, `GameVariantRegistry`, closed `DomainError` catalog, `IUseCase`, AOP use-case decorators, `IClock` / `ILoggerPort` / `IMetricsPort` / `IAuditPort`, `DomainExceptionFilter`, `HealthController` (`GET /api/health`), `JwtAuthGuard`, `RolesGuard`, PostgreSQL 16 `DatabaseModule`, TypeORM migrations, and startup seeders.
- **`src/modules/identity/`** — **PlayerAccount** registration, login, logout, profile inspection (`/api/v1/auth/*`), `bcryptjs` hashing, and `24h` stateless JWT issuance/verification (`RF-010`, `UC-012`–`UC-014`).
- **`src/modules/progress/`** — Monotonic **Progress** & **LevelRecord** synchronization (`/api/v1/progress/*`) serialized with PostgreSQL row-level locks (`SELECT ... FOR UPDATE`), plus global and per-level **LeaderboardEntry** projections (`/api/v1/leaderboard`) (`RF-011`, `RF-012`, `UC-016`, `UC-017`).
- **`src/modules/levels/`** — Public **LevelDefinition** catalog queries with weak `ETag` caching and `ADMIN`-guarded level publishing/versioned updates (`/api/v1/levels*`) (`RF-013`, `UC-019`).

---

## 2. Five Hexagonal Zones & Import Matrix

```mermaid
flowchart LR
  subgraph IN["Zone 4: Infrastructure IN (Driving Adapters)"]
    CTRL["REST Controllers + DTOs + Guards + DomainExceptionFilter"]
  end
  subgraph PIN["Zone 2a: Ports IN"]
    UC_PORT["Named UseCase Interfaces extending IUseCase"]
  end
  subgraph CORE["Zones 1 & 3: Hexagon Core (Pure TypeScript)"]
    AOP["AOP Decorators (Error -> Log -> Metrics -> Audit)"]
    APP["Core Application Use Cases"]
    DOM["Core Domain Aggregates + VOs + GameVariantRegistry"]
  end
  subgraph POUT["Zone 2b: Ports OUT"]
    REPO_PORT["Repository + Query + Security + Observability Ports"]
  end
  subgraph OUT["Zone 5: Infrastructure OUT (Driven Adapters)"]
    PG["TypeORM PostgreSQL 16 + Mappers + Bcrypt + JWT"]
  end

  CTRL --> UC_PORT
  AOP -.->|"implements"| UC_PORT
  AOP --> APP
  APP --> DOM
  APP --> REPO_PORT
  PG -.->|"implements"| REPO_PORT
```

Enforced automatically by `python tool/check_architecture.py`:

| Zone | Path Pattern | Allowed Internal Imports | External Packages |
| :--- | :--- | :--- | :--- |
| **1. Core Domain** | `**/core/domain/**` | Intra-module `core/domain/**`, `shared/core/domain/**` | Zero external or Node I/O packages; zero `Math.random()`, `Date.now()`, or no-arg `new Date()` |
| **2. Ports (In & Out)** | `**/ports/{in,out}/**` | Intra-module `core/domain/**` & `ports/**`, `shared/core/domain/**`, `shared/ports/**` | Zero external packages |
| **3. Core Application** | `**/core/application/**` | Intra-module `core/**` & `ports/**`, `shared/core/**`, `shared/ports/**` | Zero external packages |
| **4. Infrastructure In** | `**/infrastructure/in/**` | Intra-module `infrastructure/in/**`, `ports/in/**`, `core/domain/**`; `shared/core/domain/**`, `shared/ports/**`, `shared/infrastructure/in/**` | NestJS HTTP/Swagger, `class-validator`, `class-transformer` (zero ORM/DB drivers, zero concrete `core/application/**`) |
| **5. Infrastructure Out** | `**/infrastructure/out/**` | Intra-module `infrastructure/out/**`, `ports/out/**`, `core/domain/**`; `shared/core/domain/**`, `shared/ports/**`, `shared/infrastructure/out/**` | TypeORM, `pg`, `bcryptjs`, `@nestjs/jwt`, Node `crypto` (zero `infrastructure/in/**` or `core/application/**`) |
| **6. Composition Roots** | `**/*.module.ts`, `src/main.ts` | Intra-module zones, `shared/**`, and top-level `modules/*/*.module.ts` | NestJS DI/Config/Throttler/Swagger |

**Cross-module isolation:** Feature modules never import another feature module's `core/` or `infrastructure/`.

---

## 3. Persistence & Concurrency (`ADR-0006`, `ADR-0007`)

- **PostgreSQL 16 Only:** Managed via TypeORM (`synchronize: false` in all environments) and explicit SQL migrations in `src/shared/infrastructure/out/persistence/migrations/`.
- **Explicit Persistence Mapping:** Every table uses a dedicated `*OrmEntity` and `*Mapper` (`toDomain` / `toPersistence`) in `infrastructure/out/` so `core/domain/` stays free of ORM decorators.
- **Row-Locked Monotonic Sync:** Concurrent `PUT /api/v1/progress/:gameId` requests for the same `(user_id, game_id)` serialize inside a PostgreSQL transaction (`INSERT ... ON CONFLICT DO NOTHING` + `SELECT ... FOR UPDATE`).

---

## 4. Aspect-Oriented Programming (AOP) Pipeline (`RNF-08`)

Cross-cutting concerns wrap every named Driving Port (`IUseCase<TCommand, TResult>`) via `provideUseCaseWithAop` without external AOP libraries:

```typescript
export interface IUseCase<TCommand, TResult> {
  execute(command: TCommand): Promise<TResult>;
}
```

Decorator chain: `ErrorHandlingUseCaseDecorator -> LoggingUseCaseDecorator (with secret redaction) -> MetricsUseCaseDecorator -> [AuditUseCaseDecorator] -> ConcreteUseCase`.