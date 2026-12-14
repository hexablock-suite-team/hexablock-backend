# ⬡ HexaBlock Suite — Backend REST API

[![CI](https://github.com/hexablock-suite-team/hexablock-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/hexablock-suite-team/hexablock-backend/actions/workflows/ci.yml)
![NestJS](https://img.shields.io/badge/NestJS-11-E0234E?logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Architecture](https://img.shields.io/badge/Architecture-Clean%20%2B%205--Zone%20Hexagonal-blueviolet)
![Tests](https://img.shields.io/badge/Tests-156%20across%2028%20suites-success)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

**HexaBlock Suite Backend** is the variant-agnostic **NestJS + TypeScript + PostgreSQL 16** REST API powering the three active hexagonal puzzle variants of **HexaBlock Suite**: **Hexa Lines** (`hexa_lines`), **Hexa Fit** (`hexa_fit`), and **Hexa Merge** (`hexa_merge`).

Built around **Clean Architecture** structured as a **5-Zone Modular Hexagonal Architecture**, tactical DDD, and **library-free SOLID AOP**, it provides JWT authentication with role-based access control, row-locked monotonic cloud progress synchronization (`SELECT ... FOR UPDATE`), authoritative per-variant and per-level leaderboards (including guest viewing), a bounded-generic JSONB level catalog with weak `ETag` caching (`304 Not Modified`), interactive Swagger/OpenAPI documentation (`/api/docs`), and a uniform error contract across all endpoints.

> **Scope note:** *Hexa Sort* is intentionally out of scope for this project. The backend is strictly Open/Closed so any fourth variant can be added purely by registering a descriptor and validator in `GameVariantRegistry` — with zero edits to generic use cases, controllers, or PostgreSQL tables.

Semester project for **Software Development (UCAB · NRC 15671 · 2026)** · Companion Flutter client: [`hexablock-game`](https://github.com/hexablock-suite-team/hexablock-game).

---

## Table of Contents

- [REST API Overview](#rest-api-overview)
- [Architecture](#architecture)
- [Generic Engine & Variant Extensibility](#generic-engine--variant-extensibility)
- [Design Patterns](#design-patterns)
- [SOLID Principles](#solid-principles)
- [Aspect-Oriented Programming (AOP)](#aspect-oriented-programming-aop)
- [Getting Started](#getting-started)
- [Running Tests](#running-tests)
- [AI Usage Documentation](#ai-usage-documentation)
- [Contributing](#contributing)
- [Team](#team)
- [License](#license)

---

## REST API Overview

All endpoints live under `/api/v1` (except `/api/health`), return typed JSON DTOs on `2xx` responses, and map every domain/validation failure to a uniform `{ statusCode, code, message, details?, timestamp, path }` envelope across 16 closed `SCREAMING_SNAKE_CASE` error codes (`RF-015`). Interactive OpenAPI documentation is served at `/api/docs` (JSON spec at `/api/docs-json`).

| Method | Route | Auth | Success | Errors | Highlight |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `GET` | `/api/health` | — | `200` `{ status, timestamp }` | — | Liveness check for Docker / Render |
| `POST` | `/api/v1/auth/register` | — | `201` `{ accessToken, expiresInSeconds, expiresAt, user }` | `400` · `409` · `429` | Case-insensitive email/username, `bcryptjs`, `24h` JWT |
| `POST` | `/api/v1/auth/login` | — | `200` `{ accessToken, expiresInSeconds, expiresAt, user }` | `400` · `401` · `429` | Login by email or username, deterministic `expiresAt` |
| `POST` | `/api/v1/auth/logout` | 🔒 Bearer | `200` `{ loggedOut, timestamp }` | `401` | Stateless logout acknowledgement (`UC-014`) |
| `GET` | `/api/v1/auth/me` | 🔒 Bearer | `200` `AuthenticatedUserDto` | `401` | Active session & role introspection |
| `GET` | `/api/v1/progress` *(optional `?gameId=`)* | 🔒 Bearer | `200` `{ items: PlayerProgressResponseDto[] }` | `400` · `401` | Per-account progress snapshot across variants |
| `PUT` | `/api/v1/progress/:gameId` | 🔒 Bearer | `200` `PlayerProgressResponseDto` | `400` · `401` | Row-locked monotonic merge (`SELECT ... FOR UPDATE`) |
| `GET` | `/api/v1/leaderboard?gameId=&levelNumber=&limit=&offset=` | 🔓 Optional | `200` `GetLeaderboardResponseDto` | `400` · `401` | Single-query `ROW_NUMBER()` CTE; guests get `currentPlayer: null` |
| `GET` | `/api/v1/levels?gameId=hexa_fit` | — | `200` `LevelDefinitionResponseDto[]` · `304` | `400` | Public level catalog with weak `ETag` (`If-None-Match`) |
| `POST` | `/api/v1/levels` | 🔒 `ADMIN` | `201` `LevelDefinitionResponseDto` (`v1`) | `400` · `401` · `403` · `409` | Validated `config` JSONB + unique `levelId` (`409`) |
| `PUT` | `/api/v1/levels/:gameId/:levelNumber` | 🔒 `ADMIN` | `200` `LevelDefinitionResponseDto` (`v+1`) | `400` · `401` · `403` · `404` · `409` | Bumps `version` without erasing player records |

**Core Backend Business Rules Enforced:**
- **Monotonic progress (`BR-G3`):** `bestScore`, per-level `stars` (1–3), `fewestMoves`, and `shortestTimeMs` never degrade on retry or out-of-order sync; `hexa_fit` root `bestScore` equals `sum(levelRecords.bestScore)`; server stamps `achievedAt` strictly on score increase.
- **Authoritative leaderboard (`BR-G4`, `ADR-0009`):** Rankings derive strictly from synced progress (`score > 0`) with deterministic tie-breaking `score DESC, achievedAt ASC, userId ASC`. Guests query without `Authorization`; an invalid/expired Bearer token still fails fast with `401 SESSION_EXPIRED_OR_INVALID`.
- **Account & concurrency isolation (`BR-G5`):** `userId` is extracted exclusively from the verified JWT, and concurrent syncs serialize atomically in PostgreSQL 16 via `INSERT ... ON CONFLICT DO NOTHING` + `SELECT ... FOR UPDATE`.
- **API hardening (`RF-010`, `RNF-09`, `RNF-10`):** Global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), `@nestjs/throttler` rate limiting, `@Roles('ADMIN')` guard, and zero stack-trace or SQL leakage in error responses.

---

## Architecture

HexaBlock Suite Backend applies **Clean Architecture** materialized as a **5-Zone Modular Hexagonal Architecture (Ports & Adapters)** across three isolated bounded contexts (`identity`, `progress`, `levels`) plus a shared kernel (`src/shared/`) ([`ADR-0005`](docs/adr/0005-5-zone-modular-hexagonal-architecture.md)).

**Dependencies point strictly inward** toward `core/domain/` and are verified automatically on every commit and PR by [`tool/check_architecture.py`](tool/check_architecture.py).

![HexaBlock Suite Backend Clean + 5-Zone Hexagonal Architecture](docs/diagrams/clean-architecture/clean-architecture.svg)

> Editable sources: [`clean-architecture.drawio`](docs/diagrams/clean-architecture/clean-architecture.drawio) · [`clean-architecture.puml`](docs/diagrams/clean-architecture/clean-architecture.puml) · Full import matrix: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

| Clean Layer | Hexagonal Zone | Path | Responsibilities | Forbidden Imports (CI-Enforced) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Entities / Domain** | **Zone 1: Core Domain** | `**/core/domain/` | Immutable Aggregates (`User`, `PlayerProgress`, `LevelDefinition<TConfig>`), Entities (`LevelRecord`), Value Objects (`GameId`, `Score`, `Stars`, `Coord`, `FitLevelConfig`), `GameVariantRegistry`, `DomainError`. | All third-party & Node I/O packages (`@nestjs/*`, `typeorm`, `pg`, `bcryptjs`), `Math.random()`, `Date.now()`, no-arg `new Date()` ([`ADR-0002`](docs/adr/0002-domain-purity-typescript.md)). |
| **2. Use Cases** | **Zone 3: Core Application** | `**/core/application/` | 9 pure TypeScript variant-agnostic use cases and 4 library-free SOLID AOP decorators (`ErrorHandling`, `Logging`, `Metrics`, `Audit`). | `@nestjs/*`, Express, `typeorm`, `pg`, `infrastructure/`, and direct clock calls. |
| **3. Interface Adapters** | **Zones 2a & 2b: Ports** | `**/ports/{in,out}/` | Named Driving Ports (`IUseCase<TCommand, TResult>`) and Driven Ports (`IUserRepository`, `IPlayerProgressRepository`, `ILeaderboardQueryPort`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `ILoggerPort`, `IMetricsPort`, `IAuditPort`). | All external packages, `core/application/`, and `infrastructure/`. |
| **4. Frameworks & Drivers** | **Zone 4: Infra IN** | `**/infrastructure/in/` | REST Controllers, `class-validator`/Swagger DTOs, `JwtAuthGuard`, `OptionalJwtAuthGuard`, `RolesGuard`, `DomainExceptionFilter`. | Persistence/crypto packages (`typeorm`, `pg`, `bcryptjs`), concrete use cases, and `infrastructure/out/`. |
| **4. Frameworks & Drivers** | **Zone 5: Infra OUT** | `**/infrastructure/out/` | TypeORM PostgreSQL 16 `*OrmEntity`, `*Mapper`, `Postgres*Repository`, `PostgresLeaderboardQueryAdapter`, `BcryptPasswordHasher`, `JwtTokenService`, 4 explicit migrations (`synchronize: false`), idempotent seeders ([`ADR-0006`](docs/adr/0006-postgresql-16-only-and-typeorm-migrations.md)). | HTTP/Swagger packages, `infrastructure/in/`, and `core/application/`. |

**Bounded Context Isolation:** Feature modules under `src/modules/{identity,progress,levels}/` never import another module's `core/` or `infrastructure/`. Composition roots (`*.module.ts` and `src/main.ts`) perform all DI wiring.

<details>
<summary><strong>Repository Directory Layout &amp; Database Schema</strong></summary>

```text
src/
├── main.ts                          # configureApp(app): /api prefix, CORS_ORIGIN, ValidationPipe, DomainExceptionFilter, Swagger
├── app.module.ts                    # Root NestJS composition module (Config, Throttler, Database, Shared, 3 feature modules)
├── shared/                          # Shared Kernel + Cross-Cutting Infrastructure
│   ├── core/domain/                 #   GameId, UserId, UserRole, DomainError (16 codes), GameVariantRegistry, VariantLevelConfig
│   ├── core/application/aop/        #   ErrorHandling, Logging (+ redactSensitiveFields), Metrics, Audit decorators
│   ├── ports/{in,out}/              #   IUseCase<T, R>, IClock, IIdGenerator, ITokenService, ILoggerPort, IMetricsPort, IAuditPort
│   ├── infrastructure/in/           #   HealthController, JwtAuthGuard, OptionalJwtAuthGuard, RolesGuard, DomainExceptionFilter
│   └── infrastructure/out/          #   DatabaseModule (PG 16 + DB_SSL), 4 TypeORM migrations, SystemClock, Logger/Metrics/Audit
└── modules/
    ├── identity/                    # PlayerAccount auth (UC-012..014): Register/Login/Logout, Bcrypt, JWT 24h, AdminBootstrapSeeder
    ├── progress/                    # Monotonic Progress & Leaderboards (UC-016..017): PlayerProgress, FOR UPDATE, ROW_NUMBER() CTE
    └── levels/                      # Bounded-Generic Levels (UC-019): LevelDefinition<TConfig>, FitLevelConfig, ETag, 15 seeded levels
```

PostgreSQL 16 ER Diagram: [`database-er.svg`](docs/diagrams/database/database-er.svg) ([`.drawio`](docs/diagrams/database/database-er.drawio) · [`.puml`](docs/diagrams/database/database-er.puml)).

</details>

---

## Generic Engine & Variant Extensibility

Instead of duplicating controllers, use cases, or database tables per game, the entire backend is parameterized by the canonical `GameId` dimension and polymorphic contracts registered in [`GameVariantRegistry`](src/shared/core/domain/registry/GameVariantRegistry.ts). There is **zero `if (gameId === 'hexa_fit')` branching** inside any generic use case or controller.

### Parameterized Types & Bounded Generics

| Generic Type | Type Constraint | Role | Source |
| :--- | :--- | :--- | :--- |
| `IUseCase<TCommand, TResult>` | Unconstrained | Uniform Driving Port contract enabling generic use cases and transparent AOP decorator stacking across all 3 bounded contexts. | [`IUseCase.ts`](src/shared/ports/in/IUseCase.ts) |
| `VariantLevelConfig` | Abstract Interface | Common upper-bound contract (`{ readonly kind: string }`) for every variant's level payload persisted in the shared `levels.config` JSONB column. | [`GameVariantRegistry.ts`](src/shared/core/domain/registry/GameVariantRegistry.ts) |
| `ILevelConfigParser<TConfig>` | `TConfig extends VariantLevelConfig` | Bounded-generic Strategy (`parse(raw)` / `toJSON(config)`) validating untrusted JSON into typed domain config VOs (e.g. `FitLevelConfig`). | [`GameVariantRegistry.ts`](src/shared/core/domain/registry/GameVariantRegistry.ts) |
| `LevelDefinition<TConfig>` | `TConfig extends VariantLevelConfig` | Immutable bounded-generic level aggregate carrying `{ gameId, levelNumber, difficulty, version, config: TConfig }`, reused by any level-based variant. | [`LevelDefinition.ts`](src/modules/levels/core/domain/entities/LevelDefinition.ts) |

### Active Variant Instantiations

| Variant (`GameId`) | Mode | Level Parser (`ILevelConfigParser<TConfig>`) | Leaderboard Support | Progress Strategy |
| :--- | :--- | :--- | :--- | :--- |
| **`hexa_lines`** | `ENDLESS` | None (`null`) | Global (`levelNumber` omitted) | Monotonic `bestScore` |
| **`hexa_fit`** | `LEVEL_BASED` | [`HexaFitLevelConfigParser`](src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts) → `FitLevelConfig` | Global + Per-Level (`?levelNumber=N`) | Per-level `LevelRecord`s + derived `sum(bestScore)` |
| **`hexa_merge`** | `ENDLESS` | None (`null`) | Global (`levelNumber` omitted) | Monotonic `bestScore` |

### Class & Extensibility Diagrams

![HexaBlock Suite Backend Complete UML Class Diagram](docs/diagrams/class/class-diagram.svg)

> Editable sources: [`class-diagram.drawio`](docs/diagrams/class/class-diagram.drawio) · [`class-diagram.puml`](docs/diagrams/class/class-diagram.puml).

![HexaBlock Suite Backend Extensibility Overview](docs/diagrams/extensibility/extensibility.svg)

> Editable sources: [`extensibility.drawio`](docs/diagrams/extensibility/extensibility.drawio) · [`extensibility.puml`](docs/diagrams/extensibility/extensibility.puml) · Step-by-step guide (what to add vs. what never changes): **[`docs/EXTENSIBILITY.md`](docs/EXTENSIBILITY.md)**.

**OCP Proof in CI:** [`VariantExtensibility.spec.ts`](test/application/VariantExtensibility.spec.ts) registers a synthetic 4th variant (`hexa_fill`) at runtime and executes `SyncProgressUseCase`, `GetLeaderboardUseCase`, and `PublishLevelUseCase` end-to-end with **zero changes** to any generic use case or domain aggregate.

---

## Design Patterns

Per [`ADR-0008`](docs/adr/0008-backend-patterns-pragmatism-over-gof-quotas.md), patterns are applied strictly where they solve a concrete extensibility, persistence, or cross-cutting problem — never forced as artificial GoF quotas:

| Pattern | Category | Problem Solved in This Backend | Code |
| :--- | :--- | :--- | :--- |
| **Decorator (AOP)** | Structural | Wraps `IUseCase<TCommand, TResult>` with error normalization, redacted logging, duration metrics, and security audit without AOP libraries or business-logic pollution (`RNF-08`). | [`decorateUseCase.ts`](src/shared/core/application/aop/decorateUseCase.ts) · [`shared.module.ts`](src/shared/shared.module.ts) |
| **Adapter / Repository & Mapper** | Structural | Decouples pure domain aggregates from PostgreSQL 16 TypeORM entities, `bcryptjs` hashing, and `@nestjs/jwt` signing behind Driven Ports. | [`PostgresPlayerProgressRepository.ts`](src/modules/progress/infrastructure/out/PostgresPlayerProgressRepository.ts) · [`ProgressMapper.ts`](src/modules/progress/infrastructure/out/ProgressMapper.ts) |
| **Strategy / Registry** | Behavioral | Eliminates `if (gameId === ...)` switches by dispatching `ENDLESS` vs `LEVEL_BASED` rules and `ILevelConfigParser<TConfig>` polymorphically via `GameVariantRegistry`. | [`GameVariantRegistry.ts`](src/shared/core/domain/registry/GameVariantRegistry.ts) · [`HexaFitLevelConfigParser.ts`](src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts) |
| **Factory Method** | Creational | Enforces domain invariants at construction (`User.create`, `PlayerProgress.zero` / `rehydrate`, `LevelDefinition.create`, `FitLevelConfig.fromRaw`) so invalid states cannot be instantiated. | [`LevelDefinition.ts`](src/modules/levels/core/domain/entities/LevelDefinition.ts) · [`FitLevelConfig.ts`](src/modules/levels/core/domain/value-objects/FitLevelConfig.ts) |
| **Object Mother & Testing API** | Test Architecture | Separates readable `given/when/then` living specifications from technical fixture setup and fake repositories (`ADR-0004`, `ADR-0007`). | [`ProgressTestingApi.ts`](test/_support/api/ProgressTestingApi.ts) · [`LevelDefinitionMother.ts`](test/_support/mothers/LevelDefinitionMother.ts) |

---

## SOLID Principles

| Principle | Concrete Application in This Repository |
| :--- | :--- |
| **S — Single Responsibility** | [`PlayerProgress`](src/modules/progress/core/domain/entities/PlayerProgress.ts) owns only monotonic merge invariants; [`ProgressMapper`](src/modules/progress/infrastructure/out/ProgressMapper.ts) handles ORM translation; [`PostgresPlayerProgressRepository`](src/modules/progress/infrastructure/out/PostgresPlayerProgressRepository.ts) handles PostgreSQL row-locked persistence; [`ProgressController`](src/modules/progress/infrastructure/in/ProgressController.ts) handles HTTP/DTO boundaries. |
| **O — Open/Closed** | [`GameVariantRegistry`](src/shared/core/domain/registry/GameVariantRegistry.ts) and [`ILevelConfigParser<TConfig>`](src/shared/core/domain/registry/GameVariantRegistry.ts) let new variants (e.g. `hexa_fill`) plug into progress, leaderboard, and level flows without editing existing use cases, controllers, or SQL tables. |
| **L — Liskov Substitution** | Any `ILevelConfigParser<TConfig>` implementation substitutes seamlessly in `PublishLevelUseCase` / `UpdateLevelUseCase`, and every AOP decorator substitutes transparently wherever `IUseCase<TCommand, TResult>` is expected. |
| **I — Interface Segregation** | Driven Ports are split into cohesive single-purpose interfaces (`IUserRepository`, `IPlayerProgressRepository`, `ILeaderboardQueryPort`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `IIdGenerator`, `ILoggerPort`, `IMetricsPort`, `IAuditPort`). |
| **D — Dependency Inversion** | Pure TypeScript use cases depend solely on abstractions in `**/ports/out/`. Concrete PostgreSQL, `bcryptjs`, and JWT adapters are bound exclusively in NestJS composition roots (`*.module.ts`). |

```ts
// Real code from src/modules/levels/core/application/PublishLevelUseCase.ts:
// Zero variant conditionals — dispatches polymorphically through GameVariantRegistry.
const gameId = GameId.of(command.gameId);
const parser = this.variantRegistry.getRequiredLevelConfigParser(gameId);
const difficulty = Difficulty.of(command.difficulty);
const parsedConfig = parser.parse(command.config);
```

---

## Aspect-Oriented Programming (AOP)

Cross-cutting concerns are implemented **without AOP libraries** (`RNF-08`) using the SOLID **Decorator** pattern over [`IUseCase<TCommand, TResult>`](src/shared/ports/in/IUseCase.ts). Because every use case is variant-agnostic, decorating a single Driving Port automatically applies the full aspect pipeline to **Hexa Lines, Hexa Fit, Hexa Merge, and any future variant**.

```text
Controller ──► ErrorHandlingDecorator ──► LoggingDecorator ──► MetricsDecorator ──► AuditDecorator ──► Pure Use Case
```

| Order | Decorator | Cross-Cutting Concern | File |
| :---: | :--- | :--- | :--- |
| 1 | `ErrorHandlingUseCaseDecorator` | Ensures domain errors propagate cleanly while wrapping unexpected infrastructure faults without leaking internals (`RF-015`). | [`ErrorHandlingUseCaseDecorator.ts`](src/shared/core/application/aop/ErrorHandlingUseCaseDecorator.ts) |
| 2 | `LoggingUseCaseDecorator` | Logs structured start/finish/error events and duration through `ILoggerPort` while automatically redacting `password`, `passwordHash`, `accessToken`, and `authorization` via `redactSensitiveFields`. | [`LoggingUseCaseDecorator.ts`](src/shared/core/application/aop/LoggingUseCaseDecorator.ts) |
| 3 | `MetricsUseCaseDecorator` | Records execution latency (`ms`) and success/error outcome counters via `IMetricsPort` for every use-case call. | [`MetricsUseCaseDecorator.ts`](src/shared/core/application/aop/MetricsUseCaseDecorator.ts) |
| 4 | `AuditUseCaseDecorator` | Emits structured audit records via `IAuditPort` for security-sensitive mutations (`RegisterUserUseCase`, `LoginUserUseCase`, `PublishLevelUseCase`, `UpdateLevelUseCase`). | [`AuditUseCaseDecorator.ts`](src/shared/core/application/aop/AuditUseCaseDecorator.ts) |

```ts
// Real composition-root wiring from src/modules/levels/levels.module.ts:
provideUseCaseWithAop({
  provide: PUBLISH_LEVEL_USE_CASE,
  name: 'PublishLevelUseCase',
  audit: true,
  inject: [LEVEL_REPOSITORY_PORT, LEVELS_VARIANT_REGISTRY, CLOCK_PORT],
  useFactory: (
    levelRepository: ILevelRepository,
    variantRegistry: GameVariantRegistry,
    clock: IClock,
  ) => new PublishLevelUseCase(levelRepository, variantRegistry, clock),
});
```

---

## Getting Started

### Prerequisites

- **Node.js `>= 20.x`** and **npm**
- **PostgreSQL 16** (via Docker Compose or local installation)
- **Python 3.10+** (for `tool/check_architecture.py` and `tool/summarize_coverage.py`)

### Local Installation & Execution

```bash
# 1. Clone the repository
git clone https://github.com/hexablock-suite-team/hexablock-backend.git
cd hexablock-backend

# 2. Install dependencies and create your local environment file
npm install
cp .env.example .env

# 3. Start PostgreSQL 16 and run the API in watch mode
docker compose up -d postgres
npm run start:dev
```

Once running, Swagger UI is available at `http://localhost:3000/api/docs` and the health endpoint at `http://localhost:3000/api/health`.

### Cloud Deployment (Render + Supabase, [`ADR-0009`](docs/adr/0009-guest-leaderboard-access-and-cloud-deployment.md))

The repository ships a multi-stage Node 20 Alpine [`Dockerfile`](Dockerfile) that binds `0.0.0.0:$PORT`, supports `DB_SSL=true`, and configures `CORS_ORIGIN`.

- **Render (Web Service — Docker):** Connect this repository with `Runtime: Docker` and `Health Check Path: /api/health`.
- **Supabase (PostgreSQL 16):** Use the **Session Pooler** URI (port `5432`) or Direct connection — **not** the Transaction Pooler (port `6543`), because TypeORM migrations and `SELECT ... FOR UPDATE` transactions require session-level connections.

| Variable | Description | Example / Default |
| :--- | :--- | :--- |
| `PORT` | HTTP listening port bound dynamically on `0.0.0.0` | `3000` (injected by Render) |
| `DATABASE_URL` | Supabase PostgreSQL 16 Session Pooler URI (port `5432`) | `postgresql://<user>:<password>@<host>:5432/<db>` |
| `DB_SSL` | Enable PostgreSQL TLS (`ssl: { rejectUnauthorized: false }`) | `true` |
| `CORS_ORIGIN` | Comma-separated allowed browser origins (omitted = reflect origin) | `https://app.example.com` |
| `SEED_ON_BOOT` | Run idempotent migrations, 15 `hexa_fit` level upserts, and `ADMIN` bootstrap | `true` |
| `JWT_SECRET` | High-entropy JWT signing secret (injected via Render Environment) | `<secret>` |
| `ADMIN_BOOTSTRAP_EMAIL` | Email of the initial `ADMIN` account (when `SEED_ON_BOOT=true`) | `admin@example.com` |
| `ADMIN_BOOTSTRAP_USERNAME` | Username of the initial `ADMIN` account (3–32 chars) | `admin` |
| `ADMIN_BOOTSTRAP_PASSWORD` | Password of the initial `ADMIN` account (injected via Render Environment) | `<secret>` |

---

## Running Tests

The repository maintains **156 automated tests across 28 Jest suites**, following the Classical-school layered testing architecture in [`docs/TESTING_ARCHITECTURE.md`](docs/TESTING_ARCHITECTURE.md) ([`ADR-0004`](docs/adr/0004-testing-strategy.md), [`ADR-0007`](docs/adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md)):

| Suite | Command | Suites | Tests | Scope & Doubles |
| :--- | :--- | ---: | ---: | :--- |
| [`test/domain/`](test/domain/) | `npm run test:domain` | 6 | 45 | Pure domain aggregates, VOs, monotonic merge (`BR-G3`), tie-breakers (`BR-G4`), and `FitLevelConfig` validation. Zero mocks. |
| [`test/application/`](test/application/) | `npm run test:application` | 7 | 52 | 3-level specs (`*.spec.ts` → `*TestingApi` → `*Mother`) over real domain + `InMemory*` fakes, AOP decorators, and 4th-variant OCP proof. |
| [`test/integration/`](test/integration/) | `npm run test:integration` | 10 | 52 | Supertest HTTP flows, ORM mappers, `JwtAuthGuard` / `OptionalJwtAuthGuard` / `RolesGuard`, seeders, `SELECT ... FOR UPDATE` concurrency, and runtime config against **PostgreSQL 16**. |
| [`test/contracts/`](test/contracts/) | `npm run test:contracts` | 5 | 7 | Client–backend JSON fixture verification (`RNF-07`) and OpenAPI `/api/docs-json` schema assertions against **PostgreSQL 16**. |

**Conventions:** Strictly **AAA (`// Given` / `// When` / `// Then`)**, `should_<expected_result>_when_<condition>` test names, state-over-interaction assertions, and deterministic `FixedClock` — enforced automatically by [`tool/check_architecture.py`](tool/check_architecture.py).

```ts
// Real spec from test/application/ProgressUseCases.spec.ts (3-level Testing API):
it('should_sync_endless_progress_monotonically_and_stamp_achieved_at_only_on_increase_when_valid', async () => {
  // Given
  const api = new ProgressTestingApi([
    '2026-11-29T12:00:00.000Z',
    '2026-11-29T13:00:00.000Z',
  ]);

  // When: initial sync with 500, then lower sync with 300
  await api.whenSyncing({ userId, gameId: 'hexa_lines', bestScore: 500 });
  await api.whenSyncing({ userId, gameId: 'hexa_lines', bestScore: 300 });

  // Then: higher score and original achievedAt are preserved (BR-G3)
  api.thenSyncedProgressShouldHave({
    gameId: 'hexa_lines',
    bestScore: 500,
    achievedAt: '2026-11-29T12:00:00.000Z',
  });
});
```

### Verification & CI Commands

```bash
python tool/check_architecture.py   # 5-Zone Hexagonal import guards + test naming hygiene
npm run lint                        # ESLint static checks
npm run typecheck                   # TypeScript strict typecheck (tsc --noEmit)
npm run build                       # NestJS production build
npm test                            # All 4 Jest suites (156 tests; requires PostgreSQL 16)
npm run test:cov                    # Full suite with informational coverage summary
```

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs `check_architecture.py`, `lint`, `typecheck`, `build`, and all 4 Jest suites against a live `postgres:16-alpine` service container on every push and Pull Request.

---

## AI Usage Documentation

AI assistance is transparently documented in [`AI_USAGE.md`](AI_USAGE.md) in compliance with Section 7 of the project specification:

- **Tools & models used:** Antigravity (Gemini), Claude Code (Claude Opus 5.5), and GitHub Copilot — with explicit roles documented in the *Tools Used* table.
- **Chronological audit trail:** **8 detailed entries** (`Entry 001`–`Entry 008`) recording task scope, prompts, generated outputs, team modifications, and lessons learned across architecture design, implementation, contract alignment, cloud readiness, and testing.
- **Critical evaluation:** Includes the honest AI-assistance estimate, concrete examples of AI mistakes caught and fixed by the team (e.g., NestJS `ConfigService` env leakage in CI, `OptionalJwtAuthGuard` token-expiry edge cases, AAA comment discipline), and team reflections.
- **Human verification gates:** Every AI-assisted change is reviewed by the team and must pass `tool/check_architecture.py`, `npm run lint`, `npm run typecheck`, `npm run build`, and all **156 automated tests** before merging.

---

## Contributing

1. **Branching:** Never commit or push directly to `main` or `develop`. Create short-lived branches (`feature/<slug>`, `bugfix/<slug>`, `refactor/<slug>`, `docs/<slug>`) and merge via Pull Request.
2. **Conventional Commits:** All commits, PR titles, and docs are in English using `type(scope): imperative subject` (enforced locally by Husky + `commitlint`):
   - **Types:** `feat`, `fix`, `refactor`, `test`, `docs`, `style`, `chore`, `ci`, `perf`
   - **Scopes:** `identity`, `auth`, `progress`, `leaderboard`, `levels`, `aop`, `contracts`, `deploy`, `arch`, `readme`, `adr`
3. **Pull Request checklist:**
   - Run `python tool/check_architecture.py`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm test`.
   - Keep variant additions strictly additive (zero edits to generic use cases, controllers, or PostgreSQL tables).
   - Append an entry to [`AI_USAGE.md`](AI_USAGE.md) for any significant AI-assisted session.

**Additional Documentation:** [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · [`docs/EXTENSIBILITY.md`](docs/EXTENSIBILITY.md) · [`docs/TESTING_ARCHITECTURE.md`](docs/TESTING_ARCHITECTURE.md) · [`docs/adr/README.md`](docs/adr/README.md) · [`docs/use-cases/README.md`](docs/use-cases/README.md) · [`docs/REQUIREMENTS_CATALOG.md`](docs/REQUIREMENTS_CATALOG.md) · [`GLOSSARY.md`](GLOSSARY.md)

---

## Team

UCAB · Software Development (NRC 15671) · 2026

- **Daniela Castaldo**
- **Mariangel Goncalves**
- **Alessandro Ventresca**

Flutter Client: [`hexablock-suite-team/hexablock-game`](https://github.com/hexablock-suite-team/hexablock-game) · Backend API: [`hexablock-suite-team/hexablock-backend`](https://github.com/hexablock-suite-team/hexablock-backend)

## License

[MIT](LICENSE)
