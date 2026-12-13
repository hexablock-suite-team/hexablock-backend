# Testing Architecture — HexaBlock Suite (Backend NestJS / TypeScript / PostgreSQL 16)

> Mandatory testing specification for `hexablock-backend`.
> Recorded in [ADR-0004](adr/0004-testing-strategy.md), [ADR-0006](adr/0006-postgresql-16-only-and-typeorm-migrations.md), and [ADR-0007](adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md).
> Grounded in Vladimir Khorikov's 4 Pillars of Unit Testing (Classical School) and Robert C. Martin's *The Test Boundary*.

---

## 1. Non-Negotiable Rules

1. **Behavior over implementation (Classical School):** Test observable state and public contracts at pre-agreed seams (`BR-G1`–`BR-G5`, `RF-010`–`RF-015`). Never test private methods, internal helper calls, or 1-line getters.
2. **Explicit AAA structure:** Every test separates phases with `// Given`, `// When`, and `// Then` comments.
3. **Strict test naming:** Every `it(...)` / `test(...)` name matches `^should_[a-z0-9_]+_when_[a-z0-9_]+$` in English snake_case (enforced by `python tool/check_architecture.py`).
4. **State over interaction & mock hygiene:**
   - **Zero mocks (`jest.fn`, `jest.spyOn`, `jest.mock`) and zero `@nestjs/*` imports in `test/domain/`.**
   - **Zero raw `jest.fn`, `jest.spyOn`, or `jest.mock` inside `test/application/**/*.spec.ts`.** Driven repositories, hashers, token services, ID generators, and clocks use hand-written in-memory fakes (`InMemory*Repository`, `FakePasswordHasher`, `FakeTokenService`, `FixedClock`). Spies are permitted *only* inside `test/_support/api/*TestingApi.ts` for observable AOP side-effect ports (`ILoggerPort`, `IMetricsPort`, `IAuditPort`).
   - Third-party auto-mocking libraries are strictly forbidden.
5. **Determinism:** Time enters exclusively through `IClock` (`FixedClock` in tests). `Math.random()`, `Date.now()`, and no-arg `new Date()` are forbidden in `core/domain/` and `core/application/`.
6. **Agent TDD discipline:** When adding or modifying behavior, write Level 1 living specs (`Given/When/Then`) first and verify failure (**Red**), implement the minimal production code without weakening test assertions (**Green**), then refactor keeping all suites green (**Refactor**).

---

## 2. Two High-Altitude Test Seams & Four Jest Suites

| Suite | Seam | Style & Collaborators | Allowed Test Support |
| :--- | :--- | :--- | :--- |
| **`test/domain/`** | **Seam 1 (Pure Domain)** | Pure TypeScript unit specs exercising Aggregates, Value Objects, `GameVariantRegistry`, monotonic merge (`BR-G3`), tie-breakers (`BR-G4`), and `HexaFitLevelConfigParser` (`RF-013`). | `*Mother`s (`UserMother`, `ProgressMother`, `LevelDefinitionMother`) and direct VO factories (`GameId.of(...)`). Zero mocks. |
| **`test/application/`** | **Seam 1 (Driving Ports `ports/in/`)** | Sociable 3-level living specifications invoking Driving Ports (`IUseCase<TCommand, TResult>`) against real `core/domain/` and hand-written in-memory Driven Port fakes. | Strict 3-level architecture: `*.spec.ts` -> `test/_support/api/*TestingApi.ts` -> `test/_support/mothers/*Mother.ts` + `test/_support/fakes/*`. |
| **`test/integration/`** | **Seam 2 (HTTP & Persistence Boundary)** | Full NestJS `configureApp(app)` + Supertest HTTP E2E flows, persistence `*Mapper` round-trips, guards, `DomainExceptionFilter`, startup seeders, concurrent row-locking, and SQL-vs-domain parity for leaderboard tie-breaking (`best_score DESC, achieved_at ASC, user_id ASC`) against **real PostgreSQL 16** (`SEED_ON_BOOT=false` for isolated specs). | Real PostgreSQL 16 + TypeORM migrations (`synchronize: false`), `FixedClock` override where deterministic timestamps are asserted, `*Mother`s. |
| **`test/contracts/`** | **Seam 2 (Client–Backend Contracts)** | Shared JSON/OpenAPI contract fixture verification (`RNF-07`) validating request/response schemas, mandatory `gameId` filtering, and uniform error envelopes against **real PostgreSQL 16**. | Contract JSON fixtures in `test/_support/fixtures/contracts/`. |

---

## 3. Strict 3-Level Architecture for `test/application/`

```text
[Level 1: Living Specification (test/application/*.spec.ts)]
       |  calls only business-language given* / when* / then* methods
       v
[Level 2: Testing API (test/_support/api/*TestingApi.ts)]
       |  wires SUT + InMemory* fakes (and AOP port spies when testing AOP)
       |  catches DomainErrors in when* for clean assertions in then*
       v
[Level 3: Object Mother (test/_support/mothers/*Mother.ts)]
          constructs valid Aggregate Roots and shared Value Objects
```

- **Object Mothers (`*Mother.ts`)** are created exclusively for **Aggregate Roots** (`User`, `PlayerProgress`, `LevelDefinition`) or shared Value Objects — never for internal child entities (`LevelRecord` instances are constructed through their owning `PlayerProgress` aggregate).
- **Testing APIs (`*TestingApi.ts`)** encapsulate SUT construction so constructor changes in `core/application/` touch one helper file rather than dozens of `*.spec.ts` files.

---

## 4. Directory Layout

```text
test/
  _support/
    mothers/         # [Level 3] UserMother, ProgressMother, LevelDefinitionMother
    api/             # [Level 2] AuthTestingApi, AopDecoratorTestingApi, ProgressTestingApi, LeaderboardTestingApi, ListLevelsTestingApi, ManageLevelsTestingApi, VariantExtensibilityTestingApi
    fakes/           # Hand-written Driven Port fakes (InMemoryUserRepository, FixedClock, FakeTokenService, ...)
    fixtures/        # Client-backend contract JSON fixtures & >= 15 hexa_fit level fixtures
    postgres-test-env.ts
    jest.env.ts
  domain/            # [Suite 1] Pure TypeScript domain specs
  application/       # [Suite 2] 3-level Driving Port & AOP specs
  integration/       # [Suite 3] Supertest HTTP + PostgreSQL 16 persistence/mapper/guard/seeder specs
  contracts/         # [Suite 4] Client-backend JSON/OpenAPI contract specs on PostgreSQL 16
```

---

## 5. CI Pipeline & Verification Commands

Every pull request in GitHub Actions runs:

1. **Architecture & Test Hygiene Guard:** `python3 tool/check_architecture.py`
2. **Lint & Typecheck:** `npm run lint` and `npm run typecheck`
3. **Tests & Coverage (with `postgres:16-alpine` service container):** `npm run test:cov` (informational layer coverage summary via `tool/summarize_coverage.py`)
4. **Production Build:** `npm run build`
