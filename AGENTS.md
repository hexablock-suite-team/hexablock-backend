### AGENTS.md — HexaBlock Suite (Backend API)

NestJS + TypeScript REST API serving the 3 active variants of HexaBlock Suite on ONE variant-agnostic backend model: **Hexa Lines (`hexa_lines`), Hexa Fit (`hexa_fit`), Hexa Merge (`hexa_merge`)**. **Hexa Sort is NOT implemented in this project.** Do not create Sort levels, seeds, endpoints, or tests. The backend must stay generic enough that Sort (or any 4th variant) could be added later via `gameId` registration and configuration without modifying core use cases, controllers, or database schemas. The goal is **one variant-agnostic backend**, not three separate vertical APIs. Duplicated progress/leaderboard/level flows per variant is a failure.

---

#### 1. 5-Zone Modular Hexagonal Architecture (`ADR-0005`)

Bounded contexts: `src/shared/` and `src/modules/{identity,progress,levels}/`.

Each context is partitioned into five hexagonal zones plus a composition root (`*.module.ts`):

| Zone | Path | Contains | May import |
| :--- | :--- | :--- | :--- |
| **Core Domain** | `**/core/domain/` | Aggregates & Entities (`User` / `PlayerAccount`, `Progress`, `LevelDefinition`), Value Objects (`GameId`, `UserId`, `UserRole`, `LevelRecord`, `LeaderboardEntry`, `Coord`), `DomainError` catalog, `GameVariantRegistry` | TypeScript standard library, intra-module `core/domain/`, and `shared/core/domain/` only |
| **Ports (In / Out)** | `**/ports/{in,out}/` | Named Driving Ports extending `IUseCase<TCommand, TResult>`, Driven Ports (`IUserRepository`, `IPlayerProgressRepository`, `ILeaderboardQueryPort`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`, `ILoggerPort`, `IMetricsPort`, `IAuditPort`) | Intra-module `core/domain/` & `ports/`, `shared/core/domain/`, `shared/ports/` |
| **Core Application** | `**/core/application/` | Pure TypeScript use-case implementations and library-free AOP decorators (`ErrorHandlingUseCaseDecorator`, `LoggingUseCaseDecorator`, `MetricsUseCaseDecorator`, `AuditUseCaseDecorator`) | Intra-module `core/` & `ports/`, `shared/core/`, `shared/ports/` |
| **Primary Adapters (In)** | `**/infrastructure/in/` | REST Controllers, HTTP DTOs (`class-validator` / `@nestjs/swagger`), `JwtAuthGuard`, `RolesGuard`, `DomainExceptionFilter` | Intra-module `ports/in/` & `core/domain/`, `shared/core/domain/`, `shared/ports/`, `shared/infrastructure/in/`, NestJS HTTP/Swagger |
| **Secondary Adapters (Out)** | `**/infrastructure/out/` | TypeORM PostgreSQL 16 `*OrmEntity` + `*Mapper` + `Postgres*Repository` / query adapters, `BcryptPasswordHasher`, `JwtTokenAdapter`, clock, UUID, metrics, audit, migrations, seeders | Intra-module `ports/out/` & `core/domain/`, `shared/core/domain/`, `shared/ports/`, `shared/infrastructure/out/`, TypeORM/`pg`/`bcryptjs`/`@nestjs/jwt` |
| **Composition Roots** | `**/*.module.ts`, `src/main.ts` | NestJS module DI wiring (`provideUseCaseWithAop`) and application bootstrap (`configureApp`) | Intra-module zones, `shared/`, and top-level feature `*.module.ts` |

**Rules:**
- **Dependencies point inward toward `core/domain/`.** `core/domain/` has zero imports of `@nestjs/*`, ORMs (`typeorm`, `prisma`, `pg`), Express, `class-validator`, Node I/O, or any third-party package, and zero `Math.random()`, `Date.now()`, or no-arg `new Date()`.
- **`core/application/` and `ports/` have zero imports of `@nestjs/*`, Express, or ORM libraries.**
- **Strict cross-module isolation:** No feature module under `src/modules/*` may import another feature module's `core/` or `infrastructure/`.
- Use cases are generic/parameterized by `gameId`. Never create `SyncProgressForLinesUseCase` or variant-specific controllers.
- Verify boundaries on every change with `python tool/check_architecture.py`.

---

#### 2. Design patterns (pragmatism over GoF quotas, `ADR-0008`)

In this backend repository, **GoF design patterns are NOT mandatory quotas** to be forced into the codebase. The game-engine GoF quota (`Strategy` and `Abstract Factory` for board/rules/pieces) belongs primarily to the client generic game engine (`hexablock-game`). Here, the architectural focus is **5-Zone Modular Hexagonal Architecture + tactical DDD** (`ADR-0005`), and additional GoF patterns are **recommended only when they solve a real problem** of extensibility, object creation, or decoupling (e.g., eliminating `gameId` conditionals or isolating cross-cutting concerns) without over-engineering.

Don't add a pattern without a reason, and do not refactor working code or invent classes just to satisfy a pattern checklist. Record the justification for patterns in use in the PR description and the README *Design Patterns* table.

**Core backend patterns that already provide real value:**
- **Adapter / Repository & Mapper** — wrapping PostgreSQL 16 persistence (`*OrmEntity` + `*Mapper` + `Postgres*Repository`), password hashing (`bcryptjs`), and JWT signing (`@nestjs/jwt`) behind Driven Ports.
- **Decorator / Proxy (AOP)** — cross-cutting concerns over Driving Ports (`ErrorHandlingUseCaseDecorator`, `LoggingUseCaseDecorator`, `MetricsUseCaseDecorator`, `AuditUseCaseDecorator`) wired via `provideUseCaseWithAop` without external AOP libraries (`RNF-08`).
- **Strategy / Registry (`GameVariantRegistry`) & Factory** — used **only where they simplify variant-agnostic code without over-engineering** (e.g., resolving `ENDLESS` vs `LEVEL_BASED` rules and `ILevelConfigValidator` polymorphically by `GameId`), rather than forcing `Abstract Factory` or `Builder` hierarchies where a descriptor/validator suffices (`ADR-0008`).
- **Object Mother & Testing API** — 3-level test architecture (`*.spec.ts` -> `*TestingApi` -> `*Mother`) isolating living specifications from technical setup.
- Don't force Singleton: prefer scoped DI via NestJS providers wired in module composition roots.

---

#### 3. Extending the backend

- **A new variant (`gameId`) only adds descriptor/validator classes in `GameVariantRegistry` or level seed fixtures. It never edits generic use cases, controllers, or persistence tables.**
- **No `if (gameId === 'hexa_fit')` / `instanceof` switches inside generic use cases or controllers.** Variability goes through registered variant descriptors/policies (OCP, LSP).
- If a change seems to require touching generic use cases for a single variant, stop and propose an abstraction instead.
- Keep `docs/EXTENSIBILITY.md` and diagrams in sync when extension points change.

---

#### 4. Testing — follow `docs/TESTING_ARCHITECTURE.md` (mandatory, see `ADR-0004`, `ADR-0006`, `ADR-0007`)

##### Non-negotiables
- **Behavior-focused (Classical School):** cover every observable behavior, contract, business rule (`BR-G1`–`BR-G5`), and required edge case; do not write boilerplate tests for trivial 1-line getters.
- **AAA** expressed as `// Given` / `// When` / `// Then`.
- **Names:** `should_<expected_result>_when_<condition>` (English), e.g. `should_keep_higher_score_when_incoming_progress_score_is_lower`.
- **State over interaction:** assert state/results, not internal calls. Use Jest spies (`jest.fn()`) **only** inside `test/_support/api/*TestingApi.ts` for observable AOP side-effect ports (`ILoggerPort`, `IMetricsPort`, `IAuditPort`). Zero mocks in `test/domain/` and zero raw `jest.fn()`/`spyOn` in `test/application/*.spec.ts`.
- **Fast & deterministic:** inject `IClock` (`FixedClock` in tests); `domain` and `application` suites use hand-written `InMemory*` fake repositories; `integration` and `contracts` suites run against real **PostgreSQL 16**.

##### Four Jest Suites & Two High-Altitude Seams
- **`test/domain/` (Seam 1 — Pure Domain):** pure TypeScript unit tests in Jest using `*Mother`s and VOs. Zero mocks, zero `@nestjs/*`.
- **`test/application/` (Seam 1 — Driving Ports):** strict 3-level architecture (`*.spec.ts` -> fluent `*TestingApi` exposing `given*`/`when*`/`then*` over real `core/domain` + hand-written `InMemory*` fakes -> `*Mother`s).
- **`test/integration/` (Seam 2 — HTTP + Persistence Boundary):** mapper round-trips, guards, exception filter, seeders, row-locked concurrency, and Supertest HTTP flows (`configureApp(app)`) against real **PostgreSQL 16** (`SEED_ON_BOOT=false` for isolated specs).
- **`test/contracts/` (Seam 2 — Client–Backend Contracts):** JSON/OpenAPI contract fixture verification (`RNF-07`) against real **PostgreSQL 16**.

##### Layout
```text
test/
  _support/{mothers,api,fakes,fixtures}/
  domain/        # pure domain aggregates, VOs, monotonic merge, tie-breakers, level validators
  application/   # 3-level use-case & AOP specs via *TestingApi + InMemory* fakes + *Mothers
  integration/   # Supertest HTTP flows, mappers, guards, seeders & concurrency on PostgreSQL 16
  contracts/     # client-backend JSON/OpenAPI contract fixtures on PostgreSQL 16
```

##### Project-specific rules
- **Monotonic progress merge (`BR-G3`):** higher `bestScore` always wins; per-level stars (1–3), `bestScore`, `fewestMoves`, and `shortestTimeMs` never degrade on retry or out-of-order sync; `hexa_fit` root `bestScore` equals `sum(levelRecords.bestScore)`; server stamps `achievedAt` strictly on score increase.
- **Leaderboard authority (`BR-G4`):** leaderboard entries derive strictly from synced progress (`score > 0`), never from standalone score submission; deterministic tie-breaking `score DESC, achievedAt ASC, userId ASC` (`RF-012`).
- **Account isolation (`BR-G5`):** progress is isolated per `userId` and `gameId`; concurrent syncs serialize via PostgreSQL `SELECT ... FOR UPDATE`.
- **Mandatory `gameId` dimension (`RF-011`, `RF-012`, `RF-013`):** missing or unsupported `gameId` rejected with uniform HTTP 400 error envelope (`RF-015`).
- **Level validation & query (`RF-013`, `UC-019`):** canonical `{ gameId, levelNumber, difficulty, version, config }` contract; for `hexa_fit`, `sum(piece.cells.length) === figure.cells.length`, duplicate-free integer `(q, r)` coords, >= 15 valid seeded levels, weak `ETag` (`304`) on `GET /api/v1/levels?gameId=hexa_fit`.
- **Security (`RF-010`, `RNF-09`, `RNF-10`):** password hashing (`bcryptjs`), `24h` stateless JWT (`JWT_EXPIRES_IN`), 401 on invalid/expired/orphaned sessions, 403 `ADMIN` guard on level publishing/updating, global `ValidationPipe` and `@nestjs/throttler`.

---

#### 5. Git, commits and docs

* Commits, PR titles and README are in English. **Conventional Commits:** `type(scope): subject` (short imperative description). Types: `feat` `fix` `refactor` `test` `docs` `style` `chore` `ci` `perf`. Scopes: `identity`, `auth`, `progress`, `leaderboard`, `levels`, `aop`, `contracts`, `db`, `ci`, `arch`, etc.
* **Commit validation:** enforce Conventional Commits via a `commitlint` git hook so non-conforming commits are rejected before pushing.
* Small, granular commits (needed to trace AI-assisted changes). No direct pushes to `main`; branch + PR; CI must pass.
* README must keep the required sections (*Architecture*, *Generic Engine / Variant Extensibility*, *Design Patterns*, *SOLID*, *AOP*, *Getting Started*, *Running Tests*, *AI Usage*, *Contributing*, *License*).
* **Diagrams:** source files (`.puml`/`.drawio`) AND exported images live in `docs/`. Update when classes change.

---

#### 6. AI usage log (mandatory)

Every significant session appends an entry to `AI_USAGE.md` under `## Usage Log`, following the template in that file. Also keep the *Tools Used* table (tool, model, role) up to date and bump *Last updated*.

Rules: never edit or delete past entries; no secrets, credentials or user data in prompts; the team must be able to explain every line in the defense.

---

#### 7. Other conventions

* **Immutability:** domain value objects and aggregates are immutable; merges and updates return new instances.
* **AOP without libraries:** cross-cutting concerns (error handling, logging with secret redaction, metrics, audit) wrap `IUseCase<TCommand, TResult>`. No logger calls in `core/domain/` or core use-case business logic.
* **Database (`C-002`, `ADR-0006`):** PostgreSQL 16 only in the backend (Docker Compose locally, `postgres:16-alpine` in CI, PostgreSQL 16 in production) with TypeORM migrations and `synchronize: false` everywhere.
* **Swagger / OpenAPI (`RF-014`):** keep all endpoints, DTOs, auth schemes, and error responses documented in OpenAPI (`/api/docs`).
* **Definition of done:**
```bash
python tool/check_architecture.py
npm run lint
npm run typecheck
npm run build
npm test
```
*(Targeted Jest suites: `npm run test:domain`, `npm run test:application`, `npm run test:integration`, `npm run test:contracts`, and `npm run test:cov`.)*

---

#### 8. Working agreements for Agents

* Before big changes, state which bounded context and hexagonal zone (`core/domain`, `core/application`, `ports/{in,out}`, `infrastructure/{in,out}`) the code belongs to.
* If a request conflicts with these rules (e.g. `@nestjs/common` import in `core/domain/`), say so and propose a compliant alternative.
* Prefer the smallest change; don't refactor unrelated code.
* Ask when requirements are ambiguous, especially API contracts or tie-breaker rules.

##### Agent skills

* **Issue tracker:** GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.
* **Triage labels:** Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.
* **Domain docs:** Single-context layout (`GLOSSARY.md` + `docs/adr/` at the repo root). See `docs/agents/domain.md`.

---

#### 9. Specs & Single Source of Truth

* Read `docs/REQUIREMENTS_CATALOG.md`, `docs/use-cases/` (`UC-012`, `UC-013`, `UC-014`, `UC-016`, `UC-017`, `UC-019`), `GLOSSARY.md`, and `docs/adr/` (`ADR-0001`–`ADR-0007`) before implementing any feature.
* Never invent business rules, HTTP status codes, or tie-breaker formulas not defined in the specs. If something is ambiguous, stop and ask.

---

#### 10. Security, Secrets & Dependencies

* **Protected files (NEVER read, print, or modify):** `.env`, `.env.*`, `credentials.json`, `*.pem`, `*.key`, or production deploy scripts.
* **No hardcoded secrets:** JWT secrets, DB passwords, and API keys must come strictly from injected environment variables.
* **API hardening (NestJS):**
  * Enable global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) on all DTOs.
  * Enforce ownership checks on user-scoped endpoints (`userId` from verified JWT only; never trust `userId` from request body/params).
  * Apply rate limiting (`@nestjs/throttler`) globally with stricter limits on `/api/v1/auth/*`.
  * Never expose stack traces, SQL queries, or PostgreSQL internals in HTTP error responses (`RF-015`).
* **Supply chain:** Do not install new npm packages without explicit human approval.

---

#### 11. Git Safety, Branches & Output Protocol

* **Branch naming:** `feature/...`, `bugfix/...`, `refactor/...`, `test/...`.
* **Protected branches:** Never commit or push directly to `main` or `develop`.
* **Human gate:** Never run `git push` or open/merge a PR without showing the diff summary and receiving explicit approval.
* **Code conciseness:** Follow YAGNI and KISS. Use clear names; limit comments to 1–2 lines explaining *why*, never tutorial comments.
* **Agent response format:** After finishing a task, report only:
1. Files created/modified
2. `UC-###` / contract satisfied
3. Exact test/lint commands run and their results