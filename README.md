# HexaBlock Suite — Backend API

![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=github-actions&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-TypeScript-E0234E?logo=nestjs&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white)
![Architecture](https://img.shields.io/badge/Architecture-5--Zone_Hexagonal-2e75b6)
![License](https://img.shields.io/badge/License-MIT-green)

## Description

**HexaBlock Suite Backend** is the variant-agnostic REST API powering the **HexaBlock Suite** puzzle game family (**Hexa Lines** `hexa_lines`, **Hexa Fit** `hexa_fit`, and **Hexa Merge** `hexa_merge`). Built with **NestJS**, **TypeScript**, and **PostgreSQL 16** under a **5-Zone Modular Hexagonal Architecture**, it provides:

- **JWT Authentication (`RF-010`):** Player registration, case-insensitive email/username login, logout confirmation, and role-protected administrative operations with `bcryptjs` password hashing and `24h` stateless JWTs (`RNF-09`, `RNF-10`).
- **Monotonic Progress Synchronization (`RF-011`, `BR-G3`):** Per-user, per-`gameId` progress persistence serialized via PostgreSQL row-level locking (`SELECT ... FOR UPDATE`) so high scores, stars, fewest moves, and shortest times never degrade.
- **Global & Per-Level Leaderboards (`RF-012`, `BR-G4`):** Derived strictly from synchronized player progress (`score > 0`) with deterministic tie-breaking (`score DESC, achievedAt ASC, userId ASC`).
- **Generic Level Definitions (`RF-013`, `UC-019`):** Public catalog retrieval with weak `ETag` caching and `ADMIN`-guarded level publishing/updates using one canonical envelope (`gameId`, `levelNumber`, `difficulty`, `version`, `config`).
- **OpenAPI / Swagger & Consistent Errors (`RF-014`, `RF-015`):** Interactive Swagger UI (`/api/docs`) and uniform HTTP error envelopes backed by a closed `SCREAMING_SNAKE_CASE` error code catalog for ES/EN client localization.
- **PostgreSQL 16 Everywhere (`C-002`, `ADR-0006`):** Explicit TypeORM migrations (`synchronize: false`) across local Docker Compose, GitHub Actions CI (`postgres:16-alpine`), and production.

---

## Architecture

The codebase enforces a **5-Zone Modular Hexagonal Architecture** partitioned into bounded contexts (`src/shared/`, `src/modules/identity/`, `src/modules/progress/`, `src/modules/levels/`) with inward-only dependencies ([ADR-0005](docs/adr/0005-5-zone-modular-hexagonal-architecture.md)):

| Zone | Path | Responsibility |
|---|---|---|
| **Core Domain** | `**/core/domain/` | Pure TypeScript Aggregates, Entities, Value Objects (`GameId`, `UserId`, `UserRole`, `Progress`, `LevelRecord`, `LevelDefinition`), `DomainError` catalog, and `GameVariantRegistry`. Zero framework or ORM imports ([ADR-0002](docs/adr/0002-domain-purity-typescript.md)). |
| **Ports (In / Out)** | `**/ports/{in,out}/` | Named Driving Ports extending `IUseCase<TCommand, TResult>` and Driven Ports (`IUserRepository`, `IPlayerProgressRepository`, `ILeaderboardQueryPort`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `ILoggerPort`). |
| **Core Application** | `**/core/application/` | Pure TypeScript use cases and library-free AOP decorators. |
| **Primary Adapters (In)** | `**/infrastructure/in/` | REST Controllers, request/response DTOs, `JwtAuthGuard`, `RolesGuard`, and `DomainExceptionFilter`. |
| **Secondary Adapters (Out)** | `**/infrastructure/out/` | TypeORM PostgreSQL 16 `*OrmEntity` + `*Mapper` + `Postgres*Repository` adapters, `BcryptPasswordHasher`, `JwtTokenAdapter`, migrations, and seeders ([ADR-0006](docs/adr/0006-postgresql-16-only-and-typeorm-migrations.md)). |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the complete import matrix and diagrams:

- **5-Zone Modular Hexagonal Architecture:** [SVG](docs/diagrams/5-zone-hexagonal-architecture.svg) · [PlantUML Source](docs/diagrams/5-zone-hexagonal-architecture.puml)
- **Domain Model & Variant Registry:** [SVG](docs/diagrams/domain-model-and-use-cases.svg) · [PlantUML Source](docs/diagrams/domain-model-and-use-cases.puml)

---

## Domain-Driven Design & Generic Engine / Variant Extensibility

The backend is organized into three bounded contexts (`identity`, `progress`, `levels`) plus a shared kernel (`src/shared/`). Every aggregate (`User`, `PlayerProgress`, `LevelDefinition`) and value object (`GameId`, `UserId`, `UserRole`, `LevelRecord`, `LeaderboardEntry`, `Coord`) is modeled in pure TypeScript (`core/domain/`).

All backend flows are parameterized by the canonical `GameId` dimension (`hexa_lines`, `hexa_fit`, `hexa_merge`) and `GameVariantRegistry`. Adding a fourth variant requires **only** registering a new variant descriptor/validator and optional seed fixtures, with **zero modifications** to generic use cases, controllers, or PostgreSQL tables (verified by [test/application/VariantExtensibility.spec.ts](test/application/VariantExtensibility.spec.ts)).

See [docs/EXTENSIBILITY.md](docs/EXTENSIBILITY.md), [ADR-0003](docs/adr/0003-generic-gameid-and-level-schema.md), and [ADR-0007](docs/adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md).

---

## Design Patterns

| Category | Pattern | Where Applied | Justification |
|---|---|---|---|
| Behavioral | **Strategy & Registry** | `GameVariantRegistry`, `ILevelConfigValidator` | Resolves endless vs. level-based progress, leaderboard, and geometry rules (`hexa_fit` piece area == figure area) by `GameId` without conditionals in use cases. |
| Structural | **Decorator / Proxy (AOP)** | `ErrorHandlingUseCaseDecorator`, `LoggingUseCaseDecorator`, `MetricsUseCaseDecorator`, `AuditUseCaseDecorator` | Wraps any `IUseCase<TCommand, TResult>` with cross-cutting concerns without external AOP libraries (`RNF-08`). |
| Structural | **Adapter & Data Mapper** | `Postgres*Repository`, `*Mapper`, `JwtTokenAdapter`, `BcryptPasswordHasher` | Isolates PostgreSQL TypeORM entities, `bcryptjs`, and `@nestjs/jwt` behind Driven Ports (`DIP`). |
| Creational (Test) | **Object Mother & Testing API** | `*Mother`, `*TestingApi` | Decouples 3-level living specifications in `test/application/` from SUT constructor and Driven Port wiring. |

---

## SOLID Principles

- **Single Responsibility Principle (SRP):** `PlayerProgress.merge` (`src/modules/progress/core/domain/entities/PlayerProgress.ts`) enforces monotonic score/star merging, `ProgressMapper` (`src/modules/progress/infrastructure/out/ProgressMapper.ts`) translates between domain aggregates and TypeORM rows, and `LoggingUseCaseDecorator` (`src/shared/core/application/aop/LoggingUseCaseDecorator.ts`) handles structured redacted tracing.
- **Open/Closed Principle (OCP):** New game variants register a `GameVariantDescriptor` and `ILevelConfigValidator` in `GameVariantRegistry` (`src/shared/core/domain/registry/GameVariantRegistry.ts`) without editing `SyncProgressUseCase`, `GetLeaderboardUseCase`, `ListLevelsUseCase`, or `PublishLevelUseCase` (proven in `test/application/VariantExtensibility.spec.ts`).
- **Liskov Substitution Principle (LSP):** `HexaFitLevelValidator` (`src/modules/levels/core/domain/validators/HexaFitLevelValidator.ts`) and any custom `ILevelConfigValidator` are interchangeable behind `GameVariantDescriptor.levelConfigValidator`; `InMemoryPlayerProgressRepository` and `PostgresPlayerProgressRepository` honor `IPlayerProgressRepository` identically.
- **Interface Segregation Principle (ISP):** Driving Ports (`IRegisterUserUseCase`, `ISyncProgressUseCase`, `IGetLeaderboardUseCase`, `IPublishLevelUseCase`) and Driven Ports (`IUserRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `ILeaderboardQueryPort`) are narrowly scoped to each caller's exact contract.
- **Dependency Inversion Principle (DIP):** Core application use cases (`src/modules/*/core/application/`) depend exclusively on pure TypeScript port interfaces (`ports/out/`); NestJS controllers and PostgreSQL 16 TypeORM repositories (`infrastructure/out/`) depend inward on those ports.

---

## Aspect-Oriented Programming (AOP)

Cross-cutting concerns (`RNF-08`) are implemented via **SOLID Use-Case Decorators** over `IUseCase<TCommand, TResult>` with zero external AOP libraries, secret redaction on inputs/outputs, and zero logger calls inside `core/domain/` or core use-case classes.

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
