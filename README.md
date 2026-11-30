# HexaBlock Suite — Backend API

![CI](https://img.shields.io/badge/CI-GitHub_Actions-2088FF?logo=github-actions&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-TypeScript-E0234E?logo=nestjs&logoColor=white)
![Architecture](https://img.shields.io/badge/Architecture-Clean_Architecture-2e75b6)
![License](https://img.shields.io/badge/License-MIT-green)

## Description

**HexaBlock Suite Backend** is the variant-agnostic REST API powering the **HexaBlock Suite** puzzle game family (**Hexa Lines** `hexa_lines`, **Hexa Fit** `hexa_fit`, and **Hexa Merge** `hexa_merge`). Built with **NestJS** and **TypeScript** under **Clean Architecture**, it provides:

- **JWT Authentication (`RF-010`):** User registration, login, and role-protected administrative operations with hashed passwords (`RNF-09`, `RNF-10`).
- **Monotonic Progress Synchronization (`RF-011`, `BR-G3`):** Per-user, per-`gameId` progress persistence ensuring high scores, stars, best moves, and shortest times never degrade.
- **Global & Per-Level Leaderboards (`RF-012`, `BR-G4`):** Derived strictly from synchronized player progress with deterministic tie-breaking.
- **Generic Level Definitions (`RF-013`, `UC-019`):** Remote retrieval and administrative publishing of level definitions using a single unified schema with a per-`gameId` payload section.
- **OpenAPI / Swagger & Consistent Errors (`RF-014`, `RF-015`):** Interactive Swagger UI and standardized HTTP error envelopes.
- **Dual Database Support (`C-002`):** **SQLite** for zero-config local development and testing, and **PostgreSQL** for server deployment.

---

## Architecture

The codebase enforces **Clean Architecture** with four concentric layers and inward-only dependencies:

`src/domain/` ← `src/application/` ← `src/adapters/` ← `src/infrastructure/`

| Layer | Path | Responsibility |
|---|---|---|
| **Domain** | `src/domain/` | Pure TypeScript entities, value objects (`GameId`, `Progress`, `LevelRecord`, `LevelDefinition`, `LeaderboardEntry`), monotonic merge rules, tie-breakers, and level geometry validators. Zero framework or ORM imports ([ADR-0002](docs/adr/0002-domain-purity-typescript.md)). |
| **Application** | `src/application/` | Variant-agnostic use cases (`IUseCase<TInput, TOutput>`), repository/service ports (`IProgressRepository`, `ILevelRepository`, `IUserRepository`, `ITokenService`, `IPasswordHasher`, `IClock`), and AOP decorators. |
| **Interface Adapters** | `src/adapters/` | REST Controllers, DTOs, domain ↔ persistence/HTTP mappers, repository adapter implementations, and HTTP exception filters. |
| **Infrastructure** | `src/infrastructure/` | NestJS modules & DI providers, SQLite / PostgreSQL drivers ([ADR-0001](docs/adr/0001-backend-stack-nestjs-db.md)), JWT & password hashing adapters, and Swagger setup. |

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the detailed layer specification and diagrams.

---

## Generic Engine & Variant Extensibility

All backend flows are parameterized by the canonical `gameId` dimension (`hexa_lines`, `hexa_fit`, `hexa_merge`) and bounded generics over variant payloads (`TProgress`, `TLevelSpec`). Adding a fourth variant requires **only** registering a new variant policy and level validator in `GameVariantRegistry`, with **zero modifications** to generic use cases, controllers, or database schemas.

See the step-by-step guide in [docs/EXTENSIBILITY.md](docs/EXTENSIBILITY.md) and [ADR-0003](docs/adr/0003-generic-gameid-and-level-schema.md).

---

## Design Patterns

| Category | Pattern | Where Applied | Justification |
|---|---|---|---|
| Behavioral | **Strategy** | `IProgressPolicy`, `ILevelValidationStrategy`, `IRankingStrategy` | Swaps progress merging, level validation (e.g. `hexa_fit` figure area == piece area sum), and leaderboard tie-breaking per `gameId` without conditionals in use cases. |
| Creational | **Abstract Factory / Registry** | `IGameVariantBackendFactory`, `GameVariantRegistry` | Produces the coherent family of policies (progress, ranking, level validator) for each registered `gameId`. |
| Creational | **Builder** | `LevelDefinitionBuilder` | Assembles and validates generic level definitions step by step from JSON payloads (`RF-013`). |
| Structural | **Decorator / Proxy (AOP)** | `LoggingUseCaseDecorator`, `PerformanceMetricsDecorator`, `CachingUseCaseDecorator`, `AuthorizationUseCaseDecorator` | Adds cross-cutting concerns to any `IUseCase<TInput, TOutput>` without modifying business logic or importing AOP libraries (`RNF-08`). |
| Structural | **Adapter / Facade** | Persistence repositories, `JwtTokenAdapter`, `BcryptHasherAdapter` | Wraps external ORM, JWT, and crypto libraries behind application ports (`DIP`). |

---

## SOLID Principles

- **Single Responsibility Principle (SRP):** `Progress` enforces monotonic merge rules (`BR-G3`), `HexaFitLevelValidator` validates polyhex geometry (`RF-013`), `ProgressMapper` converts between domain objects and DTOs, and `LoggingUseCaseDecorator` handles execution tracing.
- **Open/Closed Principle (OCP):** New game variants plug into `GameVariantRegistry` via `IGameVariantBackendFactory` without editing `SyncProgressUseCase`, `GetLeaderboardUseCase`, or `GetLevelsUseCase`.
- **Liskov Substitution Principle (LSP):** Every variant policy and level validator honors the `IGameVariantPolicy` contract interchangeably; no `if (gameId === 'hexa_fit')` checks exist in generic use cases.
- **Interface Segregation Principle (ISP):** Application ports are narrowly focused (`IProgressRepository`, `ILevelRepository`, `IUserRepository`, `IPasswordHasher`, `ITokenService`, `IClock`).
- **Dependency Inversion Principle (DIP):** Use cases depend solely on TypeScript interfaces in `src/application/ports/`; concrete NestJS/SQLite/PostgreSQL drivers live in `src/infrastructure/` and `src/adapters/`.

---

## Aspect-Oriented Programming (AOP)

Cross-cutting concerns (`RNF-08`) are implemented via **SOLID Use-Case Decorators** over `IUseCase<TInput, TOutput>` with zero external AOP libraries and zero logger calls inside `src/domain/` or core use cases. Because use cases are generic across all variants, decorating a single use case applies the aspect to `hexa_lines`, `hexa_fit`, and `hexa_merge` simultaneously.

---

## Getting Started

### Prerequisites

- **Node.js** `>= 20.x`
- **npm** or **pnpm**
- **Python 3.10+** (for `tool/check_architecture.py`)

### Installation

```bash
npm install
cp .env.example .env
```

### Running Locally (SQLite default)

```bash
npm run start:dev
```

Swagger OpenAPI documentation is available at `http://localhost:3000/api/docs`.

---

## Running Tests

See [docs/TESTING_ARCHITECTURE.md](docs/TESTING_ARCHITECTURE.md) for the full testing methodology.

```bash
# Architecture & test naming guard
python3 tool/check_architecture.py

# Unit, application, adapter, integration, and contract tests
npm test

# Test coverage report
npm run test:cov
```

---

## AI Usage Documentation

All AI-assisted design, implementation, and verification sessions are logged in [AI_USAGE.md](AI_USAGE.md) in compliance with Section 7 of the project specification.

---

## Contributing

1. Branch from `develop` using `feature/<short-slug>` or `fix/<short-slug>`.
2. Follow **Conventional Commits** in English: `type(scope): subject` (e.g., `feat(progress): implement monotonic progress merge per gameId`).
3. Ensure `python3 tool/check_architecture.py`, linter, typecheck, and all Jest suites pass before opening a Pull Request.
4. Append a session entry to [AI_USAGE.md](AI_USAGE.md) for every significant AI-assisted task.

---

## License

MIT License.
