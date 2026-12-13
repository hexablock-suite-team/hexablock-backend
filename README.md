# HexaBlock Suite — Backend API

[![CI](https://github.com/hexablock-suite-team/hexablock-backend/actions/workflows/ci.yml/badge.svg)](https://github.com/hexablock-suite-team/hexablock-backend/actions/workflows/ci.yml)
![Tests](https://img.shields.io/badge/Tests-Unit_%7C_Integration_%7C_Contract-16a34a)
![NestJS](https://img.shields.io/badge/NestJS-TypeScript-E0234E?logo=nestjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)
![Architecture](https://img.shields.io/badge/Architecture-5--Zone_Hexagonal-2e75b6)
![License](https://img.shields.io/badge/License-MIT-green)

## Description

**HexaBlock Suite Backend** is the variant-agnostic REST API powering the **HexaBlock Suite** puzzle game family across its three active **GameVariant**s (**Hexa Lines** `hexa_lines`, **Hexa Fit** `hexa_fit`, and **Hexa Merge** `hexa_merge`). Built with **NestJS**, **TypeScript**, and **PostgreSQL 16** under a **5-Zone Modular Hexagonal Architecture**, it provides:

- **JWT Authentication (`RF-010`):** **PlayerAccount** registration, case-insensitive email/username login, logout confirmation, and role-protected administrative operations with `bcryptjs` password hashing and `24h` stateless JWTs (`RNF-09`, `RNF-10`).
- **Monotonic Progress Synchronization (`RF-011`, `BR-G3`, `BR-G5`):** Per-**PlayerAccount**, per-**GameVariant** (`gameId`) **Progress** persistence serialized via PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) so high scores and per-level **LevelRecord** metrics (stars, best score, fewest moves, shortest time) never degrade.
- **Global & Per-Level Leaderboards (`RF-012`, `BR-G4`, [ADR-0009](docs/adr/0009-guest-leaderboard-access-and-cloud-deployment.md)):** Read-only **LeaderboardEntry** projections derived strictly from synchronized **Progress** (`score > 0`) with deterministic tie-breaking (`score DESC, achievedAt ASC, userId ASC`). `GET /api/v1/leaderboard` supports optional-JWT guest read access (`200 OK` with `currentPlayer: null` when no `Authorization` header is present) while rejecting invalid or expired `Bearer` tokens with `401 SESSION_EXPIRED_OR_INVALID`.
- **Generic Level Definitions (`RF-013`, `UC-019`):** Public **LevelDefinition** catalog retrieval with weak `ETag` caching and `ADMIN`-guarded level publishing/updates using one canonical envelope (`gameId`, `levelNumber`, `difficulty`, `version`, `config`).
- **OpenAPI / Swagger & Consistent Errors (`RF-014`, `RF-015`):** Interactive Swagger UI (`/api/docs`) and uniform HTTP error envelopes backed by a closed `SCREAMING_SNAKE_CASE` error code catalog for ES/EN client localization.
- **PostgreSQL 16 & Cloud HTTPS Docker Readiness (`C-002`, [ADR-0006](docs/adr/0006-postgresql-16-only-and-typeorm-migrations.md), [ADR-0009](docs/adr/0009-guest-leaderboard-access-and-cloud-deployment.md)):** Explicit TypeORM migrations (`synchronize: false`) across local Docker Compose, GitHub Actions CI (`postgres:16-alpine`), and cloud-agnostic multi-stage Docker deployments with optional PostgreSQL TLS (`DB_SSL=true`), configurable `CORS_ORIGIN`, dynamic `PORT` binding, and idempotent boot seeding (`SEED_ON_BOOT=true`).

---

## API Endpoints

All endpoints return typed JSON DTOs directly on `2xx` responses and a uniform error envelope `{ statusCode, code, message, details?, timestamp, path }` on errors (`RF-015`). Interactive OpenAPI documentation is served at `/api/docs`.

| Method | Route | Auth | Success | Errors |
| :--- | :--- | :---: | :--- | :--- |
| `GET` | `/api/health` | — | `200` `{ status, timestamp }` | — |
| `POST` | `/api/v1/auth/register` | — | `201` `{ accessToken, expiresInSeconds, expiresAt, user }` | `400` · `409` · `429` |
| `POST` | `/api/v1/auth/login` | — | `200` `{ accessToken, expiresInSeconds, expiresAt, user }` | `400` · `401` · `429` |
| `POST` | `/api/v1/auth/logout` | 🔒 Bearer | `200` `{ loggedOut, timestamp }` | `401` |
| `GET` | `/api/v1/auth/me` | 🔒 Bearer | `200` `AuthenticatedUserDto` | `401` |
| `GET` | `/api/v1/progress` *(optional `?gameId=`)* | 🔒 Bearer | `200` `{ items: PlayerProgressResponseDto[] }` | `400` · `401` |
| `PUT` | `/api/v1/progress/:gameId` | 🔒 Bearer | `200` `PlayerProgressResponseDto` | `400` · `401` |
| `GET` | `/api/v1/leaderboard?gameId=&levelNumber=&limit=&offset=` | 🔓 Optional Bearer | `200` `GetLeaderboardResponseDto` *(guest -> `currentPlayer: null`)* | `400` · `401` |
| `GET` | `/api/v1/levels?gameId=hexa_fit` *(supports `If-None-Match`)* | — | `200` `LevelDefinitionResponseDto[]` · `304` | `400` |
| `POST` | `/api/v1/levels` | 🔒 Bearer (`ADMIN`) | `201` `LevelDefinitionResponseDto` (`v1`) | `400` · `401` · `403` · `409` |
| `PUT` | `/api/v1/levels/:gameId/:levelNumber` | 🔒 Bearer (`ADMIN`) | `200` `LevelDefinitionResponseDto` (`v+1`) | `400` · `401` · `403` · `404` · `409` |

---

## Architecture

The codebase enforces a **5-Zone Modular Hexagonal Architecture** partitioned into bounded contexts (`src/shared/`, `src/modules/identity/`, `src/modules/progress/`, `src/modules/levels/`) with inward-only dependencies ([ADR-0005](docs/adr/0005-5-zone-modular-hexagonal-architecture.md)):

| Zone | Path | Responsibility |
|---|---|---|
| **Core Domain** | `**/core/domain/` | Pure TypeScript Aggregates, Entities, Value Objects (`GameId`, `UserId`, `UserRole`, `PlayerProgress`, `LevelRecord`, `LeaderboardEntry`, `LevelDefinition`), `DomainError` catalog, and `GameVariantRegistry`. Zero framework or ORM imports ([ADR-0002](docs/adr/0002-domain-purity-typescript.md)). |
| **Ports (In / Out)** | `**/ports/{in,out}/` | Named Driving Ports extending `IUseCase<TCommand, TResult>` and Driven Ports (`IUserRepository`, `IPlayerProgressRepository`, `ILeaderboardQueryPort`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `ILoggerPort`). |
| **Core Application** | `**/core/application/` | Pure TypeScript use cases and library-free AOP decorators. |
| **Primary Adapters (In)** | `**/infrastructure/in/` | REST Controllers, request/response DTOs, `JwtAuthGuard`, `OptionalJwtAuthGuard`, `RolesGuard`, and `DomainExceptionFilter`. |
| **Secondary Adapters (Out)** | `**/infrastructure/out/` | TypeORM PostgreSQL 16 `*OrmEntity` + `*Mapper` + `Postgres*Repository` adapters, `BcryptPasswordHasher`, `JwtTokenAdapter`, migrations, and seeders ([ADR-0006](docs/adr/0006-postgresql-16-only-and-typeorm-migrations.md)). |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the complete import matrix and architectural rules.

### 5-Zone Modular Hexagonal Architecture

![5-Zone Modular Hexagonal Architecture](docs/diagrams/5-zone-hexagonal-architecture.svg)

*Editable source: [docs/diagrams/5-zone-hexagonal-architecture.puml](docs/diagrams/5-zone-hexagonal-architecture.puml)*

### Class Diagram

![Class Diagram](docs/diagrams/class-diagram.svg)

*Editable source: [docs/diagrams/class-diagram.puml](docs/diagrams/class-diagram.puml)*

### Additional Diagrams

- **Domain Model & Use Cases:** [SVG](docs/diagrams/domain-model-and-use-cases.svg) · [PlantUML Source](docs/diagrams/domain-model-and-use-cases.puml)
- **PostgreSQL 16 Entity-Relationship Schema:** [SVG](docs/diagrams/database-er.svg) · [PlantUML Source](docs/diagrams/database-er.puml)

---

## Domain-Driven Design & Generic Engine / Variant Extensibility

The backend is organized into three bounded contexts (`identity`, `progress`, `levels`) plus a shared kernel (`src/shared/`). Every aggregate (`User` / **PlayerAccount**, `PlayerProgress` / **Progress**, `LevelDefinition`) and value object (`GameId`, `UserId`, `UserRole`, `LevelRecord`, `LeaderboardEntry`, `Coord`, `FitLevelConfig`) is modeled in pure TypeScript under `core/domain/`.

### Bounded-Generic Level Contracts

Rather than passing untyped `Record<string, unknown>` payloads through domain aggregates, variant-specific level configurations use bounded generics rooted in `src/shared/core/domain/registry/GameVariantRegistry.ts` and `src/modules/levels/core/domain/entities/LevelDefinition.ts`:

- **`VariantLevelConfig`**: Minimal upper-bound marker interface (`readonly kind: string`) implemented by every variant's strongly-typed level configuration value object.
- **`ILevelConfigParser<TConfig extends VariantLevelConfig>`**: Pure-domain parser/serializer port (`parse(raw: unknown): TConfig` and `toJSON(config: TConfig): Record<string, unknown>`) resolved polymorphically via `GameVariantRegistry.getRequiredLevelConfigParser(gameId)`.
- **`LevelDefinition<TConfig extends VariantLevelConfig>`**: Immutable bounded-generic aggregate root preserving one canonical envelope (`gameId`, `levelNumber`, `difficulty`, `version`, `config: TConfig`, `updatedAt`) across all level-based **GameVariant**s (`RF-013`, `UC-019`).

**Why `TConfig extends VariantLevelConfig`?** The upper bound guarantees compile-time type safety and pure-domain invariant enforcement for each variant's configuration while keeping generic use cases (`ListLevelsUseCase`, `PublishLevelUseCase`, `UpdateLevelUseCase`), repositories (`ILevelRepository`, `PostgresLevelRepository`), and PostgreSQL `JSONB` persistence completely variant-agnostic.

**Reference instantiation (`hexa_fit`):** `FitLevelConfig` (`src/modules/levels/core/domain/value-objects/FitLevelConfig.ts`) implements `VariantLevelConfig` (`kind = 'hexa_fit'`), validating duplicate-free axial `Coord` geometry, `sum(piece.cells.length) === figure.cells.length`, optional `parMoves`/`parSeconds`, optional per-variant unique `levelId` (enforced via PostgreSQL partial unique index as `409 DUPLICATE_LEVEL_ID`), and optional `solution` steps; `HexaFitLevelConfigParser` (`src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts`) implements `ILevelConfigParser<FitLevelConfig>` and is registered in `createLevelsVariantRegistry()`.

**Slug validation vs. capability registry:** `GameId.of(raw)` (`src/shared/core/domain/value-objects/GameId.ts`) validates canonical slug syntax only (`^[a-z][a-z0-9_]{1,31}$`) without hardcoding active variants. `GameVariantRegistry` (`src/shared/core/domain/registry/GameVariantRegistry.ts`) is the single source of truth for supported **GameVariant**s, play modes (`ENDLESS` vs `LEVEL_BASED`), leaderboard capabilities, and level parsers. Adding a fourth **GameVariant** requires **only** registering a new `GameVariantDescriptor` (and optional `ILevelConfigParser<TConfig>` / seed fixtures), with **zero modifications** to generic use cases, controllers, or PostgreSQL tables (verified by [test/application/VariantExtensibility.spec.ts](test/application/VariantExtensibility.spec.ts)).

![Variant Extensibility Diagram](docs/diagrams/extensibility.svg)

*Editable source: [docs/diagrams/extensibility.puml](docs/diagrams/extensibility.puml)*

See [docs/EXTENSIBILITY.md](docs/EXTENSIBILITY.md), [ADR-0003](docs/adr/0003-generic-gameid-and-level-schema.md), [ADR-0007](docs/adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md), [ADR-0008](docs/adr/0008-backend-patterns-pragmatism-over-gof-quotas.md), and [ADR-0009](docs/adr/0009-guest-leaderboard-access-and-cloud-deployment.md).

---

## Design Patterns

Pattern selection follows pragmatism over GoF quotas ([ADR-0008](docs/adr/0008-backend-patterns-pragmatism-over-gof-quotas.md)) — patterns are applied only where they solve concrete extensibility, decoupling, or cross-cutting problems:

| Category | Pattern | Where Applied | Justification |
|---|---|---|---|
| Behavioral | **Strategy & Registry** | [GameVariantRegistry](src/shared/core/domain/registry/GameVariantRegistry.ts), [HexaFitLevelConfigParser](src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts) (`ILevelConfigParser<TConfig>`) | Resolves endless vs. level-based **Progress**, **LeaderboardEntry**, and **LevelDefinition** rules (`hexa_fit` piece area == figure area) polymorphically by `GameId` without conditionals in use cases. |
| Structural | **Decorator / Proxy (AOP)** | [decorateUseCase](src/shared/core/application/aop/decorateUseCase.ts), [ErrorHandlingUseCaseDecorator](src/shared/core/application/aop/ErrorHandlingUseCaseDecorator.ts), [LoggingUseCaseDecorator](src/shared/core/application/aop/LoggingUseCaseDecorator.ts), [MetricsUseCaseDecorator](src/shared/core/application/aop/MetricsUseCaseDecorator.ts), [AuditUseCaseDecorator](src/shared/core/application/aop/AuditUseCaseDecorator.ts) | Wraps any `IUseCase<TCommand, TResult>` with cross-cutting concerns without external AOP libraries (`RNF-08`). |
| Structural | **Adapter & Data Mapper** | [PostgresPlayerProgressRepository](src/modules/progress/infrastructure/out/PostgresPlayerProgressRepository.ts), [ProgressMapper](src/modules/progress/infrastructure/out/ProgressMapper.ts), [JwtTokenService](src/modules/identity/infrastructure/out/JwtTokenService.ts), [BcryptPasswordHasher](src/modules/identity/infrastructure/out/BcryptPasswordHasher.ts) | Isolates PostgreSQL TypeORM entities, `bcryptjs`, and `@nestjs/jwt` behind Driven Ports (`DIP`). |
| Creational (Test) | **Object Mother & Testing API** | [ProgressMother](test/_support/mothers/ProgressMother.ts), [ProgressTestingApi](test/_support/api/ProgressTestingApi.ts) (`*Mother`, `*TestingApi`) | Decouples 3-level living specifications in `test/application/` from SUT constructor and Driven Port wiring. |

---

## SOLID Principles

- **Single Responsibility Principle (SRP):** `PlayerProgress.merge` ([PlayerProgress.ts](src/modules/progress/core/domain/entities/PlayerProgress.ts)) enforces monotonic **Progress** and **LevelRecord** merging, `ProgressMapper` ([ProgressMapper.ts](src/modules/progress/infrastructure/out/ProgressMapper.ts)) translates between domain aggregates and TypeORM rows, and `LoggingUseCaseDecorator` ([LoggingUseCaseDecorator.ts](src/shared/core/application/aop/LoggingUseCaseDecorator.ts)) handles structured redacted tracing.
- **Open/Closed Principle (OCP):** New **GameVariant**s register a `GameVariantDescriptor` and optional `ILevelConfigParser<TConfig>` in `GameVariantRegistry` ([GameVariantRegistry.ts](src/shared/core/domain/registry/GameVariantRegistry.ts)) without editing `SyncProgressUseCase`, `GetLeaderboardUseCase`, `ListLevelsUseCase`, `PublishLevelUseCase`, or `UpdateLevelUseCase` (proven in [VariantExtensibility.spec.ts](test/application/VariantExtensibility.spec.ts)).
- **Liskov Substitution Principle (LSP):** `HexaFitLevelConfigParser` ([HexaFitLevelConfigParser.ts](src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts)) and any custom `ILevelConfigParser<TConfig>` are interchangeable behind `GameVariantDescriptor.levelConfigParser`; `InMemoryPlayerProgressRepository` and `PostgresPlayerProgressRepository` honor `IPlayerProgressRepository` identically.
- **Interface Segregation Principle (ISP):** Driving Ports (`IRegisterUserUseCase`, `ISyncProgressUseCase`, `IGetLeaderboardUseCase`, `IPublishLevelUseCase`) and Driven Ports (`IUserRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `ILeaderboardQueryPort`) are narrowly scoped to each caller's exact contract.
- **Dependency Inversion Principle (DIP):** Core application use cases (`src/modules/*/core/application/`) depend exclusively on pure TypeScript port interfaces (`ports/out/`); NestJS controllers and PostgreSQL 16 TypeORM repositories (`infrastructure/out/`) depend inward on those ports.

---

## Aspect-Oriented Programming (AOP)

Cross-cutting concerns (`RNF-08`) are implemented via **SOLID Use-Case Decorators** over [IUseCase](src/shared/ports/in/IUseCase.ts) (`IUseCase<TCommand, TResult>`) with zero external AOP libraries and zero logger calls inside `core/domain/` or concrete use cases. Every Driving Port is wrapped in the module composition root via `provideUseCaseWithAop` ([shared.module.ts](src/shared/shared.module.ts)) -> [decorateUseCase.ts](src/shared/core/application/aop/decorateUseCase.ts) in the following chain:

1. **[ErrorHandlingUseCaseDecorator](src/shared/core/application/aop/ErrorHandlingUseCaseDecorator.ts):** Centralizes error logging and rethrows domain errors cleanly without polluting business logic.
2. **[LoggingUseCaseDecorator](src/shared/core/application/aop/LoggingUseCaseDecorator.ts):** Records structured entry/exit/duration traces using [redactSensitiveFields.ts](src/shared/core/application/aop/redactSensitiveFields.ts) to mask passwords, hashes, and JWT tokens.
3. **[MetricsUseCaseDecorator](src/shared/core/application/aop/MetricsUseCaseDecorator.ts):** Measures execution duration and success/failure counts per use case.
4. **[AuditUseCaseDecorator](src/shared/core/application/aop/AuditUseCaseDecorator.ts):** Emits audit records on security-sensitive operations (registration, login, and admin level publishing/updates).

Because all aspects target the generic `IUseCase` contract, they apply automatically to every active **GameVariant** (`hexa_lines`, `hexa_fit`, `hexa_merge`) and any future registered variant (`OCP`, `DIP`), verified in [AuthAopDecorators.spec.ts](test/application/AuthAopDecorators.spec.ts).

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20.x`
- **PostgreSQL 16** (via Docker Compose or local PostgreSQL 16 installation)
- **Python 3.10+** (for `tool/check_architecture.py`)

### Installation & Local PostgreSQL 16

```bash
npm install
docker compose up -d postgres
npm run start:dev
```

Swagger OpenAPI documentation is available at `http://localhost:3000/api/docs`.

### Production Docker / Cloud HTTPS Deployment ([ADR-0009](docs/adr/0009-guest-leaderboard-access-and-cloud-deployment.md))

Build the cloud-agnostic multi-stage Node 20 Alpine image:

```bash
docker build -t hexablock-backend .
```

Configure the container runtime with environment variables injected by your cloud platform (Render, Railway, Fly.io, Cloud Run, etc.) behind HTTPS TLS termination:

| Variable | Description | Example / Default |
|---|---|---|
| `PORT` | HTTP listening port bound dynamically by the container | `3000` (or platform-injected `PORT`) |
| `DATABASE_URL` | PostgreSQL 16 connection URI for managed cloud database | `postgresql://<user>:<password>@<host>:5432/<db>` |
| `DB_SSL` | Enable PostgreSQL TLS connection (`ssl: { rejectUnauthorized: false }`) | `true` (cloud managed PostgreSQL) |
| `CORS_ORIGIN` | Comma-separated allowed browser origins (omitted = reflect origin) | `https://app.example.com,https://admin.example.com` |
| `SEED_ON_BOOT` | Run idempotent migrations, starter **LevelDefinition** seeding, and default `ADMIN` bootstrap on startup | `true` |
| `JWT_SECRET` | High-entropy signing secret injected via platform secret manager (never commit) | `<injected-by-secret-manager>` |
| `ADMIN_BOOTSTRAP_EMAIL` | Email of the default `ADMIN` created when `SEED_ON_BOOT=true` | `admin@example.com` |
| `ADMIN_BOOTSTRAP_USERNAME` | Username of the default `ADMIN` (3–32 chars: letters, digits, `_` `.` `-`) | `admin` |
| `ADMIN_BOOTSTRAP_PASSWORD` | Initial password of the default `ADMIN`, injected via secret manager (never commit) | `<injected-by-secret-manager>` |

#### Platform Quick Notes (Render + Supabase / Heroku)

- **Render (Docker) + Supabase (PostgreSQL 16):** Create a Render Web Service pointed at this repository (`Runtime: Docker`, `Health Check Path: /api/health`). In Supabase, use the **Session Pooler** URI (port `5432`) or Direct connection — **not** the Transaction Pooler (port `6543`), because TypeORM migrations and `SELECT ... FOR UPDATE` transactions require session-level connections — and set `DB_SSL=true`, `SEED_ON_BOOT=true`, and `JWT_SECRET`.
- **Heroku (Node.js buildpack):** The repository includes a root `Procfile` (`web: node dist/main`). Provision Heroku Postgres (or Supabase Session Pooler), set `DB_SSL=true`, `SEED_ON_BOOT=true`, and `JWT_SECRET`, and deploy; Heroku automatically runs `npm run build` and starts `web`.

### Default admin account

The backend creates its first `ADMIN` account on startup through `AdminBootstrapSeeder` (`UC-012`). It runs only when `SEED_ON_BOOT=true` and `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_USERNAME`, and `ADMIN_BOOTSTRAP_PASSWORD` are all set; otherwise it is skipped. Seeding is idempotent: if an account with that email or username already exists, it is left untouched if it is already an admin, or promoted to admin while keeping its own password. The password is never reset from the environment. 
- **Locally:** copy `.env.example` to `.env`, set the three `ADMIN_BOOTSTRAP_*` values and start the app.
- **In production:** set the same variables as secrets in the hosting provider (never commit them) and deploy with `SEED_ON_BOOT=true`.

---

## Running Tests

See [docs/TESTING_ARCHITECTURE.md](docs/TESTING_ARCHITECTURE.md) for the full 4-suite testing methodology.

```bash
# 5-zone architecture & test hygiene guard
python tool/check_architecture.py

# Domain, application, PostgreSQL 16 integration, and contract suites
npm test

# Informational coverage report
npm run test:cov
```

---

## AI Usage Documentation

All AI-assisted design, implementation, and verification sessions are logged in [AI_USAGE.md](AI_USAGE.md) in compliance with Section 7 of the project specification.

---

## Contributing

1. Branch from `develop` / feature integration branch using `feature/<short-slug>` or `fix/<short-slug>`.
2. Follow **Conventional Commits** in English: `type(scope): subject` (e.g., `refactor(identity): migrate auth slice to 5-zone hexagonal module`).
3. Ensure `python tool/check_architecture.py`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm test` pass before opening a Pull Request.
4. Append a session entry to [AI_USAGE.md](AI_USAGE.md) for every significant AI-assisted task.

---

## License

MIT License.
