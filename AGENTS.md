```markdown
### AGENTS.md — HexaBlock Suite (Backend API)

NestJS + TypeScript REST API serving the 3 active variants of HexaBlock Suite on ONE variant-agnostic backend model: **Hexa Lines (`hexa_lines`), Hexa Fit (`hexa_fit`), Hexa Merge (`hexa_merge`)**. **Hexa Sort is NOT implemented in this project.** Do not create Sort levels, seeds, endpoints, or tests. The backend must stay generic enough that Sort (or any 4th variant) could be added later via `gameId` registration and configuration without modifying core use cases, controllers, or database schemas. The goal is **one variant-agnostic backend**, not three separate vertical APIs. Duplicated progress/leaderboard/level flows per variant is a failure.

---

#### 1. Clean Architecture

Layers (inner → outer): `src/domain/` → `src/application/` → `src/adapters/` → `src/infrastructure/`

| Layer | Contains | May import |
| :--- | :--- | :--- |
| **`src/domain/`** | Entities, Value Objects (`GameId`, `UserId`, `Progress`, `LevelRecord`, `LevelDefinition`, `LeaderboardEntry`), monotonic progress merge (`BR-G3`), leaderboard rules (`BR-G4`), level validation strategies (`IGameVariantPolicy`, `ILevelValidator`) | TypeScript standard library only |
| **`src/application/`** | Generic use cases (`RegisterUserUseCase`, `LoginUserUseCase`, `SyncProgressUseCase`, `GetLeaderboardUseCase`, `GetLevelsUseCase`, `UpsertLevelUseCase`), ports (`IUserRepository`, `IProgressRepository`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`, `IClock`), AOP use-case decorators | `domain/` |
| **`src/adapters/`** | Controllers/Presenters, HTTP DTOs, Mappers, repository adapter implementations, exception translators | `domain/`, `application/` |
| **`src/infrastructure/`** | NestJS modules & DI wiring, TypeORM/PostgreSQL (PostgreSQL 16 in Docker locally & production per `C-002`), JWT/Passport adapters, Swagger/OpenAPI setup, validation pipes | everything |

**Rules:**
- **Dependencies point inward only.** Inner layers never import outer ones.
- **`src/domain/` has zero imports of `@nestjs/*`, ORM (`typeorm`, `prisma`, `pg`, `sqlite3`, `better-sqlite3`), Express, `class-validator`, HTTP, or any third-party package.** Check `domain/` imports on every change (`domain` must not import external libraries).
- **`src/application/` has zero imports of `@nestjs/*`, Express, or ORM libraries.**
- Use cases are generic/parameterized by `gameId`. Never create `SyncProgressForLinesUseCase` or variant-specific controllers.
- Frameworks/DB/HTTP are deferrable details behind ports.

---

#### 2. Design patterns (use where they pay off, justify each)

Don't add a pattern without a reason. Record the justification in the PR description and the README *Design Patterns* table.

**Mandatory & core backend patterns:**
- **Strategy** — variant-specific progress validation/merging, leaderboard ranking tie-breakers, and level payload validation are swappable (`IProgressPolicy`, `ILevelValidationStrategy`, `IRankingStrategy`).
- **Abstract Factory / Registry** — one `IGameVariantBackendFactory` per `gameId` produces the variant's progress model policy, level validator, and leaderboard ranking strategy, registered in `GameVariantRegistry`.
- **Builder** — step-by-step construction and structural validation of generic level definitions (`LevelDefinitionBuilder`) with a shared envelope and per-`gameId` section (`RF-013`, validating `piece-area == figure-area` for `hexa_fit`).
- **Decorator / Proxy (AOP)** — cross-cutting concerns over use cases (`LoggingUseCaseDecorator`, `PerformanceMetricsDecorator`, `AuthorizationUseCaseDecorator`, `CachingUseCaseDecorator`, `ErrorHandlingDecorator`) implemented without external AOP libraries (`RNF-08`).
- **Adapter / Facade** — wrapping ORM persistence (PostgreSQL 16), password hashing (bcrypt), and JWT signing behind application ports (`IUserRepository`, `IProgressRepository`, `ILevelRepository`, `IPasswordHasher`, `ITokenService`).
- Don't force Singleton: prefer scoped DI via NestJS providers wired in `src/infrastructure/`.

---

#### 3. Extending the backend

- **A new variant (`gameId`) only adds strategy/factory classes or level configuration. It never edits generic use cases, controllers, or persistence tables.**
- **No `if (gameId === 'hexa_fit')` / `instanceof` switches inside generic use cases or controllers.** Variability goes through registered variant policies/interfaces (OCP, LSP).
- If a change seems to require touching generic use cases for a single variant, stop and propose an abstraction instead.
- Use bounded generics (`TProgress extends IProgressPayload`, `TLevelSpec extends IVariantLevelSpec`) where type-safe polymorphism across variants pays off, and document why in README.
- Keep `docs/EXTENSIBILITY.md` and diagrams in sync when extension points change.

---

#### 4. Testing — follow `docs/TESTING_ARCHITECTURE.md` (mandatory, see `docs/adr/0004-testing-strategy.md`)

##### Non-negotiables
- **Behavior-focused (Classical School):** cover every observable behavior, contract, business rule (`BR-G1`–`BR-G5`), and required edge case; do not write boilerplate tests for trivial 1-line getters.
- **AAA** expressed as `// Given` / `// When` / `// Then`.
- **Names:** `should_<expected_result>_when_<condition>` (English), e.g. `should_keep_higher_score_when_incoming_progress_score_is_lower`.
- **State over interaction:** assert state/results, not internal calls. Use Jest mocks/spies (`jest.fn()`) **only** when the interaction IS the observable behavior (AOP decorators/logging/metrics/cache). Zero mocks in `domain/`.
- **Refactor resistance:** tests must survive internal refactors.
- **Fast & deterministic:** no `Math.random()` or raw `Date.now()` / `new Date()` in `domain/` (inject `IClock`); unit and application tests use hand-written in-memory fake repositories.

##### Hybrid / Layered test architecture
- **`test/domain/`:** pure TypeScript unit tests with Jest. Direct constructors for simple VOs (`GameId`, `Score`, `LevelRecord`); fluent **Builders** (`ProgressBuilder`, `LevelDefinitionBuilder`, `UserBuilder`) for complex aggregates. Zero mocks.
- **`test/application/`:** **sociable** use-case tests against real `src/domain/` + hand-written **in-memory fake repositories** (`InMemoryUserRepository`, `InMemoryProgressRepository`, `InMemoryLevelRepository`, `FakePasswordHasher`, `FakeTokenService`, `FixedClock`). Lightweight **Test Harness** when multi-port setup repeats.
- **`test/adapters/`:** controller/presenter unit tests and DTO/persistence mapper round-trips.
- **`test/integration/`:** end-to-end HTTP endpoint tests with NestJS + supertest covering JWT auth (`RF-010`), progress sync with mandatory `gameId` (`RF-011`), global & per-level leaderboards (`RF-012`), generic level fetch/upsert & validation for all ≥15 `hexa_fit` levels (`RF-013`), and consistent HTTP error envelopes (`RF-015`).
- **`test/contracts/`:** lightweight **JSON/OpenAPI contract fixture tests** verifying client–backend request/response DTO schemas, mandatory `gameId` filtering, and HTTP error structures (`RNF-07`).

##### Layout
```text
test/
  _support/{builders,harnesses,fakes,fixtures}/
  domain/        # entities, VOs, monotonic merge, ranking tie-breakers, level validators
  application/   # generic use cases & AOP decorators
  adapters/      # controllers, presenters & persistence/DTO mapper round-trips
  integration/   # HTTP API end-to-end flows (Supertest) & Hexa Fit JSON levels
  contracts/     # client-backend JSON/OpenAPI contract fixtures

```

##### Project-specific rules

* **Required edge cases & invariants:**
* **Monotonic progress merge (`BR-G3`):** higher `bestScore` always wins; per-level stars (1–3), `bestScore`, `fewestMoves`, and `shortestTimeMs` never degrade on retry or out-of-order sync.
* **Leaderboard authority (`BR-G4`):** leaderboard entries derive strictly from synced progress, never from standalone score submission; deterministic tie-breaking (`RF-012`, e.g. earlier `achievedAt` or fewer moves/time).
* **Account isolation (`BR-G5`):** progress is isolated per `userId` and `gameId`.
* **Mandatory `gameId` dimension (`RF-011`, `RF-012`, `RF-013`):** missing or unsupported `gameId` rejected with consistent HTTP 400/422 error envelope (`RF-015`).
* **Level validation & query (`RF-013`, `UC-019`):** generic schema with per-`gameId` section; for `hexa_fit`, sum of piece cell counts must equal target figure cell count (`sum(piece.areas) == figure.area`), no duplicate coordinates, ≥15 valid levels. Serving `GET /levels?gameId=hexa_fit` must return active levels ordered by `levelNumber`; reject missing/invalid `gameId` with HTTP 400.
* **Security (`RF-010`, `RNF-09`, `RNF-10`):** password hashing verification (bcrypt), JWT expiration/invalid signature rejection (401), role/admin guard on level publishing (`UC-019`, 403), DTO input validation.


* Every AI-generated code path must be covered by tests before commit.
* CI runs all suites plus `src/domain/`, `src/application/`, and `src/adapters/` import checks; line coverage is informational (no hard % threshold).

---

#### 5. Git, commits and docs

* Commits, PR titles and README are in English. **Conventional Commits:** `type(scope): subject` (short imperative description). Types: `feat` `fix` `refactor` `test` `docs` `style` `chore` `ci` `perf`. Scopes: `auth`, `progress`, `leaderboard`, `levels`, `aop`, `contracts`, `db`, `ci`, etc. Example: `feat(progress): implement monotonic progress merge per gameId`
* **Commit validation:** enforce Conventional Commits via a `commitlint` git hook so non-conforming commits are rejected before pushing.
* Small, granular commits (needed to trace AI-assisted changes). No direct pushes to `main`; branch + PR; CI must pass.
* README must keep the required sections (*Architecture*, *Generic Engine / Variant Extensibility*, *Design Patterns*, *SOLID*, *AOP*, *Getting Started*, *Running Tests*, *AI Usage*, *Contributing*, *License*).
* **Diagrams:** source files (`.puml`/`.drawio`) AND exported images live in `docs/`. Update when classes change.

---

#### 6. AI usage log (mandatory)

Every significant session appends an entry to `AI_USAGE.md` under `## Usage Log`, following the template in that file. Also keep the *Tools Used* table (tool, model, role) up to date and bump *Last updated*.

Entry format (increment `XXX`: `001`, `002`, …):

```markdown
### Entry XXX — Task overview title

**Task:** description of the asked task.

**Session Prompts (paraphrase):** paraphrase of the user's prompts for this task.

**Result obtained:** tangible results (files/folders, code, tests, compilation).

**Team modifications:** modifications the team made to the AI output (may be none).

**Lessons learned:** what the session taught.

```

Rules: never edit or delete past entries; no secrets, credentials or user data in prompts; the team must be able to explain every line in the defense.

---

#### 7. Other conventions

* **Immutability:** domain value objects and progress snapshots are immutable; merges and updates return new instances.
* **AOP without libraries:** cross-cutting concerns (logging, metrics, auth, cache, error handling) are decorators/proxies over use cases (`IUseCase<TInput, TOutput>`). No logger calls in `src/domain/` or core use-case business logic.
* **Backend sync & contracts:** `gameId` is a mandatory dimension for progress, leaderboard, and levels. One level schema with a per-`gameId` section.
* **Database (`C-002`):** PostgreSQL 16 (in Docker locally and server/production), configured in `src/infrastructure/` behind repository ports. Unit tests use in-memory fake repositories.
* **Swagger / OpenAPI (`RF-014`):** keep all endpoints, DTOs, auth schemes, and error responses documented in OpenAPI.
* **Definition of done:** no generic use-case edits for variant-specific rules, docs/diagrams updated when architecture changes, `AI_USAGE.md` entry added for major tasks, and all verification commands passing:
```bash
npm run lint
npm run build
npm test

```


*(Targeted Jest suites are also available: `npm run test:domain`, `npm run test:application`, `npm run test:adapters`, `npm run test:integration`, `npm run test:contracts`, and `npm run test:cov`.)*

---

#### 8. Working agreements for Agents

* Before big changes, state which layer (`domain`, `application`, `adapters`, `infrastructure`) the code belongs to.
* If a request conflicts with these rules (e.g. `@nestjs/common` import in `src/domain/`), say so and propose a compliant alternative.
* Prefer the smallest change; don't refactor unrelated code.
* Ask when requirements are ambiguous, especially API contracts or tie-breaker rules.

##### Agent skills

* **Issue tracker:** GitHub Issues via the `gh` CLI. See `docs/agents/issue-tracker.md`.
* **Triage labels:** Default five-role vocabulary (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.
* **Domain docs:** Single-context layout (`GLOSSARY.md` + `docs/adr/` at the repo root). See `docs/agents/domain.md`.

---

#### 9. Specs & Single Source of Truth

* Read `docs/specs/REQUIREMENTS_CATALOG.md`, `docs/use-cases/` (specifically `UC-012`, `UC-013`, `UC-014`, `UC-016`, `UC-017`, `UC-019`), `specs/entity-model.md`, and `specs/api-contracts.md` / `specs/level-schema.json` before implementing any feature.
* Never invent business rules, HTTP status codes, or tie-breaker formulas not defined in the specs. If something is ambiguous, stop and ask.

---

#### 10. Security, Secrets & Dependencies

* **Protected files (NEVER read, print, or modify):** `.env`, `.env.*`, `credentials.json`, `*.pem`, `*.key`, or production deploy scripts.
* **No hardcoded secrets:** JWT secrets, DB passwords, and API keys must come strictly from injected environment variables.
* **API hardening (NestJS):**
* Enable global `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) on all DTOs.
* Enforce ownership checks on user-scoped endpoints (`userId` from verified JWT only; never trust `userId` from request body/params).
* Apply rate limiting (`@nestjs/throttler`) on auth, sync, and leaderboard endpoints.
* Never expose stack traces, SQL queries, or PostgreSQL internals in HTTP error responses (`RF-015`).


* **Supply chain:** Do not install new npm packages without explicit human approval.

---

#### 11. Git Safety, Branches & Output Protocol

* **Branch naming:** `feature/UC-###-short-name`, `bugfix/issue-###-short-name`, `refactor/...`, `test/...`.
* **Protected branches:** Never commit or push directly to `main` or `develop`.
* **Human gate:** Never run `git push` or open/merge a PR without showing the diff summary and receiving explicit approval.
* **Code conciseness:** Follow YAGNI and KISS. Use clear names; limit comments to 1–2 lines explaining *why*, never tutorial comments.
* **Agent response format:** After finishing a task, report only:
1. Files created/modified
2. `UC-###` / contract satisfied
3. Exact test/lint commands run and their results



```

```