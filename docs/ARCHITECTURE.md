# HexaBlock Suite Architecture — Backend (NestJS / TypeScript)

## 1. Architectural Overview

The HexaBlock Suite backend is a variant-agnostic REST API built with **NestJS** and **TypeScript** following **Clean Architecture** (Robert C. Martin). It manages user accounts and JWT authentication (`RF-010`), monotonic progress synchronization per `gameId` (`RF-011`), global and per-level leaderboards (`RF-012`), remote level definitions with a generic schema and per-`gameId` section (`RF-013`), OpenAPI/Swagger documentation (`RF-014`), and consistent HTTP error envelopes (`RF-015`).

## 2. Concentric Layers & Dependency Rule

Dependencies point **inward only**:

`src/domain/` ← `src/application/` ← `src/adapters/` ← `src/infrastructure/`

| Layer | Directory | Responsibilities | Allowed Imports |
|---|---|---|---|
| **Domain** | `src/domain/` | Entities (`PlayerAccount`, `Progress`, `LevelDefinition`), Value Objects (`GameId`, `LevelRecord`, `LeaderboardEntry`, `Coord`, `Shape`, `Piece`), monotonic merge rules (`BR-G3`), leaderboard tie-breakers (`BR-G4`), variant validation strategies (`IGameVariantPolicy`, `ILevelValidationStrategy`). | TypeScript standard library only (`ADR-0002`). Zero `@nestjs/*`, ORM, or third-party packages. |
| **Application** | `src/application/` | Variant-agnostic use cases (`RegisterUserUseCase`, `LoginUserUseCase`, `SyncProgressUseCase`, `GetLeaderboardUseCase`, `GetLevelsUseCase`, `UpsertLevelUseCase`), ports (`IUserRepository`, `IProgressRepository`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`), and AOP use-case decorators (`LoggingUseCaseDecorator`, `PerformanceMetricsDecorator`, `CachingUseCaseDecorator`, `AuthorizationUseCaseDecorator`). | `src/domain/` and `src/application/` only. |
| **Interface Adapters** | `src/adapters/` | HTTP Controllers, request/response DTOs, domain ↔ persistence/HTTP mappers, repository adapter implementations, and HTTP exception translators (`RF-015`). | `src/domain/`, `src/application/`, and `src/adapters/`. |
| **Infrastructure** | `src/infrastructure/` | NestJS modules & dependency injection wiring, ORM/Database drivers (**SQLite** locally and **PostgreSQL** in production per `C-002`), JWT/bcrypt drivers, Swagger/OpenAPI bootstrap (`RF-014`), environment configuration. | All layers and third-party libraries. |

## 3. Aspect-Oriented Programming (AOP) Strategy

Cross-cutting concerns (`RNF-08`) are implemented **without external AOP libraries** by applying the **Decorator / Proxy pattern** over a generic use-case contract:

```typescript
export interface IUseCase<TInput, TOutput> {
  execute(input: TInput): Promise<TOutput>;
}
```

Because use cases are parameterized by `gameId` rather than duplicated per game variant, wrapping a single generic use case (such as `SyncProgressUseCase` or `GetLeaderboardUseCase`) with `LoggingUseCaseDecorator`, `PerformanceMetricsDecorator`, or `CachingUseCaseDecorator` automatically applies the aspect across all variants (`hexa_lines`, `hexa_fit`, `hexa_merge`).
