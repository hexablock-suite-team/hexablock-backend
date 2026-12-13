# AI Usage Documentation

**Repository:** hexablock-backend — HexaBlock Suite Backend (NestJS REST API)
**Course:** Desarrollo de Software NRC 15671
**Last updated:** 2026-12-13

---

## Tools Used

| Tool        | Model                   | Role                                                                                                                                                                |
| ----------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Antigravity | Gemini 4 Argon (High)   | Extract shared project skills/specifications from the client repo and adapt Clean Architecture, ADR, CI, and testing docs for the NestJS backend.                   |
| Antigravity | Gemini 4 Argon (Medium) | Scaffold the NestJS + TypeScript project under Clean Architecture layers, configure Commitlint/Husky, ESLint/Prettier, Jest/Supertest suites, and verify CI checks. |
| Antigravity | Gemini 4 Carbon (Medium) | Document ADR-0008 pattern pragmatism, author PlantUML class/ER/extensibility diagrams, refactor level configs to bounded generics (`VariantLevelConfig` / `ILevelConfigParser`), and decouple `GameId` slug validation from `GameVariantRegistry`. |
| Antigravity | Gemini 4 Carbon (High) / Gemini 4 Neon (Medium) | Orchestrate client–backend contract grilling (`Q1`–`Q12`), implement optional-JWT guest leaderboard access (`ADR-0009`), multi-stage Docker / `DB_SSL` / `CORS_ORIGIN` deployment readiness, `expiresAt` auth session timestamp (`Q11-A`), UML diagram sync, README API table, and final audit. |
| Claude Code | Claude Opus 5.5 | Add `parSeconds`, per-variant unique `levelId` (`409 DUPLICATE_LEVEL_ID`), and `solution` to `FitLevelConfig`, create PostgreSQL 16 constraint migration, and replace starter fixtures with the 15 real `hexa_fit` levels from `hexablock-game`. |

---

## Usage Log Template

### Entry XXX — Task overview title

**Task:** description of the asked task.

**Session Prompts (paraphrase):** paraphrasing of the session user's prompts to complete the task at hand.

**Result obtained:** tangible results obtained. Files/Folders, code, tests, compilation.

**Team modifications:** description for the team's asked modifications to the provided implementation. There could be none.

**Lessons learned:** what is the lesson learned behind the session?

---

## Usage Log

### Entry 001 — Extract shared project assets and adapt architecture & testing standards for the NestJS backend

**Task:** Identify all shared folders and documents from the Flutter client repository (`hexablock-game`), exclude client-only Dart/Flutter source directories (`lib/`, `android/`, `web/`), and adapt the engineering rules (`AGENTS.md`, `CLAUDE.md`), domain glossary (`GLOSSARY.md`), architecture/testing/extensibility documentation (`docs/`), ADRs (`docs/adr/0001`–`0004`), `.gitignore`, GitHub Actions CI pipeline (`.github/workflows/ci.yml`), and Clean Architecture guard scripts (`tool/check_architecture.py`, `tool/summarize_coverage.py`) for the NestJS + TypeScript backend.

**Session Prompts (paraphrase):** "Review the Flutter client repository and identify which folders and files should be shared with the new NestJS backend repository. Then copy all recommended shared files (excluding client-only folders like `lib/`) and adapt the Dart/Flutter rules, docs, `.gitignore`, and CI scripts directly to NestJS/TypeScript so they are ready to paste into the backend repository."

**Result obtained:**

- Copied shared agent skills and lockfile (`.agents/`, `.claude/`, `skills-lock.json`), project specifications (`docs/EnunciadoProyecto-HexaBlockSuite.html`, `docs/REQUIREMENTS_CATALOG.md`), agent workflow configs (`docs/agents/`), and the 19 use-case specifications (`docs/use-cases/`).
- Adapted `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `README.md`, `.gitignore`, `docs/ARCHITECTURE.md`, `docs/TESTING_ARCHITECTURE.md`, `docs/EXTENSIBILITY.md`, and `docs/adr/0001`–`0004` to NestJS + TypeScript + SQLite/PostgreSQL + Jest/Supertest.
- Adapted `.github/workflows/ci.yml`, `tool/check_architecture.py`, and `tool/summarize_coverage.py` to enforce TypeScript Clean Architecture layer boundaries (`src/domain/`, `src/application/`, `src/adapters/`) and `should_<expected_result>_when_<condition>` test naming in Jest (`*.spec.ts` / `*.test.ts`).

**Team modifications:** Confirmed excluding Dart's `lib/` directory and requested pre-adapting all Dart-specific configuration and documentation files to NestJS before moving them to the new repository.

**Lessons learned:** Separating shared domain specifications (`GLOSSARY.md`, `REQUIREMENTS_CATALOG.md`, `docs/use-cases/`) from stack-specific enforcement (`ADR-0001`–`0004`, `tool/check_architecture.py`, `.gitignore`) allows the backend repository to inherit the exact same Clean Architecture discipline, `gameId` contracts, and Classical-school testing conventions without carrying over Dart/Flutter build artifacts.

### Entry 002 — Scaffold NestJS Clean Architecture skeleton, Commitlint hook, and layered Jest test suites

**Task:** Prepare the repository for NestJS development by configuring `package.json`, TypeScript (`tsconfig.json`, `tsconfig.build.json`), `nest-cli.json`, ESLint/Prettier, Commitlint + Husky `commit-msg` hook, `.env.example`, the four Clean Architecture layers (`src/domain/`, `src/application/`, `src/adapters/`, `src/infrastructure/`), and the layered test architecture (`test/_support/`, `test/domain/`, `test/application/`, `test/adapters/`, `test/integration/`, `test/contracts/`).

**Session Prompts (paraphrase):** "Check Markdown lint issues in `docs/adr/README.md` and `AGENTS.md`, ensure Conventional Commits and `commitlint` rules from section 1.5.1 are documented, organize existing repository files into granular Conventional Commits in English, and prepare the repository for NestJS."

**Result obtained:**

- Configured NestJS 10, TypeScript 5, Jest 29, Supertest, Swagger/OpenAPI (`@nestjs/swagger`), ESLint, Prettier, `.env.example`, and `@commitlint/cli` with `.husky/commit-msg`.
- Created the pure TypeScript domain value object `GameId` (`hexa_lines`, `hexa_fit`, `hexa_merge`) and `DomainError` in `src/domain/`, generic ports (`IUseCase`, `IClock`) in `src/application/`, `HealthController` in `src/adapters/`, and `AppModule`, `SystemClock`, and `src/main.ts` in `src/infrastructure/`.
- Added `FixedClock` test fake and initial unit, adapter, and HTTP integration tests (`test/domain/GameId.spec.ts`, `test/adapters/HealthController.spec.ts`, `test/integration/HealthController.integration.spec.ts`) passing `tool/check_architecture.py`, `npm run lint`, `npm run typecheck`, `npm run test:cov`, and `npm run build`.

**Team modifications:** Requested fixing Markdown lint warnings (`MD060`, `MD031`, `MD032`, `MD036`, `MD040`) and committing all repository assets in granular English Conventional Commits.

**Lessons learned:** Exporting `configureApp(app)` from `src/main.ts` allows Supertest integration tests to apply the exact same global prefix (`/api`), `ValidationPipe`, and OpenAPI setup as production without duplicating bootstrap logic.

### Entry 003 — OCP 4th-variant extensibility proof, OpenAPI verification, architecture diagrams, and README completion

**Task:** Implement Ticket 07 (`RNF-01`, `RF-014`, `RNF-17`): prove Open/Closed variant extensibility with a synthetic 4th variant (`hexa_custom_test`) without editing core use cases, controllers, or DB tables; verify cross-context level version-bump preservation of `LevelRecord`s and per-level leaderboard rankings; verify complete OpenAPI `/api/docs-json` schema coverage; and finalize `README.md`, editable `.puml` + `.svg` diagrams in `docs/diagrams/`, and `AI_USAGE.md`.

**Session Prompts (paraphrase):** "Implement Ticket 07 on branch `feature/ticket-07-ocp-openapi-diagrams`: add an automated 4th-variant OCP extensibility test, verify `PUT /api/v1/levels/hexa_fit/:levelNumber` preserves player `LevelRecord`s and per-level leaderboard rankings, verify `/api/docs-json` OpenAPI schemas and endpoints, update `README.md` and `docs/diagrams/*.{puml,svg}`, append to `AI_USAGE.md`, and pass all checks."

**Result obtained:**

- Added `GameId.registerSyntheticForTest` / `unregisterSyntheticForTest` in `src/shared/core/domain/value-objects/GameId.ts` (explicitly rejecting `hexa_sort` and leaving `ACTIVE_GAME_IDS` untouched) along with `test/_support/api/VariantExtensibilityTestingApi.ts` and `test/application/VariantExtensibility.spec.ts` exercising `SyncProgressUseCase`, `GetLeaderboardUseCase`, `PublishLevelUseCase`, and `ListLevelsUseCase` for synthetic `LEVEL_BASED` and `ENDLESS` variants.
- Extended `test/integration/LevelsCatalog.integration.spec.ts` to assert that `PUT /api/v1/levels/hexa_fit/1` increments `version` to `2` while preserving both synced `LevelRecord`s and per-level leaderboard rankings (`GET /api/v1/leaderboard?gameId=hexa_fit&levelNumber=1`).
- Added `test/contracts/OpenApiDocs.spec.ts` verifying `/api/docs-json` exposes `/api/health`, `/api/v1/{auth,progress,leaderboard,levels}`, Bearer JWT security scheme, all DTO schemas, and error responses.
- Created `docs/diagrams/5-zone-hexagonal-architecture.{puml,svg}` and `docs/diagrams/domain-model-and-use-cases.{puml,svg}`, and updated `README.md` with DDD/extensibility links and concrete per-principle SOLID examples.

**Team modifications:** None.

**Lessons learned:** Parameterizing every use case and repository by `GameId` and `GameVariantRegistry` lets a synthetic 4th variant flow through progress sync, leaderboards, and level validation without touching any use case, controller, or PostgreSQL table.

### Entry 004 — Document ADR-0008 pattern pragmatism, testing standards, and PlantUML class/ER/extensibility diagrams

**Task:** Record `ADR-0008` establishing Hexagonal + tactical DDD pragmatism over forced GoF quotas in the backend, update `AGENTS.md`, `docs/adr/0003-generic-gameid-and-level-schema.md`, `docs/adr/README.md`, and `docs/TESTING_ARCHITECTURE.md`, add the Windows PlantUML CLI anti-hang rule, and export complete class, PostgreSQL 16 ER, and variant-extensibility diagrams under `docs/diagrams/`.

**Session Prompts (paraphrase):** "Document ADR-0008 clarifying pragmatic design pattern usage in the backend, refine `TESTING_ARCHITECTURE.md`, generate and export `class-diagram`, `database-er`, and `extensibility` PlantUML diagrams without CLI hangs on Windows, and save all changes into granular Conventional Commits for GitHub."

**Result obtained:**

- Added `docs/adr/0008-backend-patterns-pragmatism-over-gof-quotas.md` and updated `docs/adr/0003-generic-gameid-and-level-schema.md`, `docs/adr/README.md`, and `AGENTS.md` to align design-pattern expectations with 5-Zone Modular Hexagonal Architecture + tactical DDD.
- Updated `docs/TESTING_ARCHITECTURE.md` with explicit Red-Green-Refactor TDD discipline, `PlayerProgress` Aggregate Root naming, and SQL-vs-domain leaderboard tie-breaker parity.
- Added `docs/diagrams/class-diagram.{puml,svg,pdf}`, `docs/diagrams/database-er.{puml,svg}`, `docs/diagrams/extensibility.{puml,svg}`, and `.agents/rules/plantuml-export.md`.

**Team modifications:** Requested saving all pending changes on a compliant branch in granular English Conventional Commits ready for GitHub push and merge review.

**Lessons learned:** Invoking the JDK binary directly with headless flags avoids Windows `javapath` sandbox hangs when exporting `.puml` diagrams to `.svg`, keeping editable diagram sources and rendered assets synchronized in version control.

### Entry 005 — Refactor level configuration domain to bounded generics and decouple GameId slug validation

**Task:** Refactor `shared` and `levels` domain models to replace `ILevelConfigValidator` and untyped `Record<string, unknown>` inside `LevelDefinition` with bounded generics (`VariantLevelConfig`, `ILevelConfigParser<TConfig extends VariantLevelConfig>`, `LevelDefinition<TConfig extends VariantLevelConfig>`, `HexaFitLevelConfigParser`), and decouple `GameId` from a closed variant list so `GameId.of(raw)` validates slug syntax (`^[a-z][a-z0-9_]{1,31}$`) while `GameVariantRegistry` acts as the single source of truth for supported variants.

**Session Prompts (paraphrase):** "Read `AGENTS.md` and `docs/TESTING_ARCHITECTURE.md`, then refactor `shared/core/domain` and `levels` to use bounded generics (`VariantLevelConfig`, `ILevelConfigParser<TConfig>`, `LevelDefinition<TConfig>`) and decouple `GameId.of(raw)` slug validation, adapt `LevelMapper`/`PostgresLevelRepository`/use cases without breaking HTTP contracts or DTOs, add a 4th-variant extensibility test with `ILevelConfigParser<FakeSortConfig>` without touching `GameId` or use cases, and verify architecture, lint, typecheck, tests, E2E, and build."

**Result obtained:**

- Added `VariantLevelConfig` and `ILevelConfigParser<TConfig extends VariantLevelConfig>` in `src/shared/core/domain/registry/GameVariantRegistry.ts`, updated `GameVariantDescriptor<TConfig>`, and decoupled `GameId` (`src/shared/core/domain/value-objects/GameId.ts`) to validate slug syntax only, removing `registerSyntheticForTest` from production.
- Implemented `FitLevelConfig implements VariantLevelConfig` (`kind = 'hexa_fit'`), replaced `HexaFitLevelValidator` with `HexaFitLevelConfigParser`, parameterized `LevelDefinition<TConfig extends VariantLevelConfig>` with `readonly config: TConfig`, and adapted `LevelSnapshotMapper`, `ListLevelsUseCase`, `PublishLevelUseCase`, `UpdateLevelUseCase`, `LevelMapper`, `PostgresLevelRepository`, and `HexaFitLevelsSeeder`.
- Updated domain, application, and integration tests and added `FakeSortConfig` / `FakeSortLevelConfigParser` extensibility specs in `test/domain/GameVariantRegistry.spec.ts`, `test/domain/LevelDomain.spec.ts`, and `test/application/VariantExtensibility.spec.ts`, passing `check_architecture.py`, `lint`, `typecheck`, `test`, `test:e2e`, and `build`.

**Team modifications:** None.

**Lessons learned:** Separating syntactic identifier validation (`GameId.of`) from capability and parser registration (`GameVariantRegistry` + `ILevelConfigParser<TConfig>`) eliminates test-only production hooks while giving `LevelDefinition<TConfig>` end-to-end compile-time type safety inside the domain.

### Entry 006 — Par time, unique levelId, and the real 15-level Hexa Fit seed (issue #7)

**Task:** Add `parSeconds` next to `parMoves` in the `hexa_fit` level config (domain, DTOs, migration, Swagger), store the client-side `levelId` (unique per `gameId`, `409` on publish/update) and the reference `solution`, and replace the made-up seed with a backend-owned copy of the 15 game levels from `hexablock-game/assets/levels/levels.json`, upserted idempotently.

**Session Prompts (paraphrase):** "In the level response DTO the par only has moves; add seconds like the client format, in the create DTO, entity, migration and Swagger, respecting the architecture. Then seed the 15 Hexa Fit levels from the client's levels.json (read it only) with the same levelId, order, shape, pieces, par and solution, runnable more than once without duplicates. Check whether the backend uses hexa_fit or hexa-fit." Follow-ups: keep `parMoves` + `parSeconds` flat, keep the backend config format, drop `order` (ignored like any unknown field), enforce `levelId` uniqueness with a partial unique index and `409`, and leave the level-identity ADR for another branch.

**Result obtained:**

- `FitLevelConfig` parses and serializes optional `parSeconds`, `levelId` (trimmed) and `solution` (`{ pieceId, rotation: 0-5, origin }`, each piece once); `order` is ignored.
- Migration `1765497600000-AddLevelParSecondsAndLevelIdConstraints` adds `CHK_levels_par_seconds` and the partial unique index `UQ_levels_game_level_id`; `PostgresLevelRepository` translates that violation into the new `DuplicateLevelIdError` (`DUPLICATE_LEVEL_ID`, mapped to `409`), and `InMemoryLevelRepository` mirrors the rule.
- `HexaFitLevelsData.ts` now holds the 15 game levels in the client's format (generated once, read-only, from `levels.json` `schemaVersion` 1); `HexaFitClientLevelConverter` translates them, and `HexaFitLevelsSeeder` upserts by `(gameId, levelNumber)`: insert if missing, replace and bump `version` if changed, no-op if identical. A `levelId` already used by another level stops the seed (and boot) with an error naming the level number and `levelId`, instead of skipping it; every run logs inserted/updated/unchanged counts.
- UML diagrams (`class-diagram`, `domain-model-and-use-cases`, `extensibility`, `database-er`) show the new config fields, the `levelId` index and the upsert seeder.
- Swagger documents the new config fields (shared `HexaFitConfigApiDoc`) and the `409` on publish and update; ADR-0007 reflects the contract and the 16-code catalog.
- Tests at the three agreed seams: domain parsing, publish/update use cases through `ManageLevelsTestingApi`, and HTTP + real PostgreSQL 16 (seed, `409`, DB constraints, OpenAPI).
- Verified the backend uses `hexa_fit` everywhere; `hexa-fit` only appears as an invalid slug in `GameId.spec.ts` and as a rejected route in ADR-0003.

**Team modifications:** Chose flat `parMoves` + `parSeconds` over the client's `par: { moves, seconds }`, kept the backend config format, asked to ignore (not reject) `order`, required `levelId` uniqueness with `409`, chose fail-fast over skip-with-warning when seeding hits a `levelId` clash, and asked for no commit so the diff could be reviewed first.

**Lessons learned:** A cross-row rule such as `levelId` uniqueness belongs in a database index translated at the adapter, not in a per-level parser. Reviewing the client while planning showed that client↔backend progress sync does not match today (route, `levelId` vs `levelNumber` keys, field names); that is tracked as out of scope in issue #7.

### Entry 007 — Guest leaderboard access, cloud HTTPS Docker readiness, ADR-0009, and documentation sync (PR #6)

**Tool / Model:** Antigravity (`Gemini 4 Carbon (High)` / `Gemini 4 Neon (Medium)`).

**Task:** Audit backend completion against the project rubric, run structured client–backend contract grilling (`Q1`–`Q12`), implement unauthenticated guest read access on `GET /api/v1/leaderboard` (`OptionalJwtAuthGuard`), prepare cloud-agnostic HTTPS deployment (`Dockerfile`, `.dockerignore`, `DB_SSL`, `CORS_ORIGIN`), record `ADR-0009`, re-export UML diagrams, and synchronize `README.md`, `docs/EXTENSIBILITY.md`, and `docs/use-cases/README.md`.

**Session Prompts (paraphrase):** "Act as orchestrator to audit our checklist against the project rubric and compare the team's reference API table. Run `/grill-with-docs` for Fase 1 and Fase 2, break Q1–Q10 and Fase 2 into vertical tickets, implement them via subagents, add an `API Endpoints` table to `README.md`, fix the failing CI test, and open/merge PR #6."

**Result obtained:**

- Added `OptionalJwtAuthGuard` and updated `LeaderboardController`, `GetLeaderboardUseCase`, `PostgresLeaderboardQueryAdapter`, `InMemoryLeaderboardQueryAdapter`, `UC-017`, and application/integration/contract suites so requests without `Authorization` return `200 OK` (`currentPlayer: null`) while malformed/expired Bearer tokens still fail with `401 SESSION_EXPIRED_OR_INVALID`.
- Added multi-stage `Dockerfile`, `.dockerignore`, `DB_SSL=true` support in `DatabaseModule`, configurable `CORS_ORIGIN` in `src/main.ts`, and `test/integration/RuntimeConfig.integration.spec.ts`.
- Created immutable `docs/adr/0009-guest-leaderboard-access-and-cloud-deployment.md`, marked `ADR-0007` as partially superseded, re-exported `class-diagram.svg` and `5-zone-hexagonal-architecture.svg`, rewrote `docs/EXTENSIBILITY.md` around bounded generics (`hexa_fill`), repaired `docs/use-cases/README.md`, and added the live CI badge, embedded diagrams, bounded-generics rationale, and `API Endpoints` table to `README.md`.

**Team modifications:** Rejected the reference image's flat `/leaderboard/{gameId}` and `{ success, data }` wrapper in favor of our existing REST/OpenAPI design, explicitly requested guest read access on `GET /api/v1/leaderboard`, kept `Q11`/`Q12` paused until team vote, and requested adding the `API Endpoints` summary table to `README.md`.

**Lessons learned:** NestJS `new ConfigService(internalConfig)` prioritizes `process.env` over constructor values; isolating config unit tests from `process.env` prevented a CI-only failure when GitHub Actions injected `DATABASE_URL`.

### Entry 008 — Pre-delivery polish: `expiresAt` via `IClock` (`Q11-A`), Render+Supabase/Heroku readiness, test hygiene, and Critical Evaluation

**Tool / Model:** Antigravity (`Gemini 4 Carbon (Medium)` / `Gemini 4 Neon (Medium)`).

**Task:** Perform a full pre-delivery audit against all backend use cases (`UC-012`–`UC-019`), testing standards (`docs/TESTING_ARCHITECTURE.md`), and course rubric (`EnunciadoProyecto-HexaBlockSuite.html`); add deterministic `expiresAt` (ISO-8601 via `IClock`) to auth session responses (`Q11-A`), add Heroku `Procfile` and Render + Supabase deployment guidance, fix remaining README/test hygiene details, and complete the mandatory `Critical Evaluation` section of `AI_USAGE.md`.

**Session Prompts (paraphrase):** "Review the entire project against all use cases, Q11/Q12 (we voted Option A on both), README routes, testing architecture/TDD, and professor rubric. Add `expiresAt` computed via `IClock`, apply the README and test hygiene fixes, prepare deployment for Render+Supabase or Heroku, and complete `AI_USAGE.md`."

**Result obtained:**

- Added `expiresAt` (ISO-8601 computed from `IClock` + `expiresInSeconds`) to `AuthSessionResult`, `issueAuthSession`, `RegisterUserUseCase`, `LoginUserUseCase`, `IdentityModule`, `AuthSessionResponseDto`, `AuthTestingApi`, `auth-contract.fixture.json`, and `AuthContract.spec.ts`.
- Added root `Procfile` (`web: node dist/main`), explicit `0.0.0.0` container bind in `src/main.ts`, and Render + Supabase (Session Pooler port `5432`) / Heroku notes plus `409` on `PUT /api/v1/levels/:gameId/:levelNumber` in `README.md`.
- Separated `// When` and `// Then` in `test/integration/LevelsCatalog.integration.spec.ts`, updated stale class references in `docs/TESTING_ARCHITECTURE.md`, and completed `## Critical Evaluation` in `AI_USAGE.md`.

**Team modifications:** Confirmed Option A for both `Q11` and `Q12` across the Flutter and backend teams and requested full cloud deployment readiness for Render + Supabase and Heroku.

**Lessons learned:** Checking every deliverable line-by-line against the grading rubric before delivery catches small high-impact omissions (such as `expiresAt`, a missing `409` status in the README table, or an undocumented `Co-Authored-By` model in `AI_USAGE.md`) that automated tests alone do not flag.

---

## Critical Evaluation

### Estimated AI-Assisted Code Share

Approximately **80%** of implementation boilerplate (NestJS module wiring, Swagger DTOs, TypeORM mappers/migrations, PlantUML diagram syntax, and initial Jest test scaffolding) was drafted with AI assistance (`Antigravity` with Gemini models and `Claude Code` with Claude Opus 5.5). **100%** of architectural decisions, bounded-generic design direction, client–backend contract negotiations (`Q1`–`Q12`), domain boundary enforcement, code reviews, PR merges, and final acceptance verification were led and validated by the team.

### Suboptimal or Incorrect AI Outputs Detected and Corrected

1. **Untyped level configuration (`Record<string, unknown>`) in domain aggregates (PR #5):** Initial AI-generated level code stored untyped JSON objects inside `LevelDefinition` and used a test-only `GameId.registerSyntheticForTest` hook. The team identified that this weakened bounded-generic type safety (`§3.1`) and leaked test hooks into production, directing a refactor to `VariantLevelConfig`, `ILevelConfigParser<TConfig extends VariantLevelConfig>`, `LevelDefinition<TConfig>`, and syntax-only `GameId.of()`.
2. **CI-only test failure from NestJS `ConfigService` precedence (PR #6):** An AI-generated `RuntimeConfig` test passed locally using `new ConfigService({ DATABASE_URL, DB_SSL })` but failed in GitHub Actions because NestJS `ConfigService` reads `process.env.DATABASE_URL` before constructor defaults. The team inspected the failing CI log and isolated the test double from `process.env`, restoring `143/143` passing tests.
3. **Cross-row `levelId` uniqueness modeled at the wrong layer (PR #8):** Rather than attempting cross-row uniqueness checks inside a pure per-level domain parser, the team enforced `UQ_levels_game_level_id` as a PostgreSQL 16 partial unique index translated at `PostgresLevelRepository` into `409 DUPLICATE_LEVEL_ID`, and chose fail-fast boot seeding over silent skipping on `levelId` clashes.
4. **Windows PlantUML sandbox hang (PR #4):** Invoking bare `java` hung indefinitely inside the Windows sandbox due to Oracle's `javapath` shim. The team diagnosed the root cause and codified a deterministic JDK 22 headless export rule so all `.puml` sources and `.svg` renders remain synchronized.

### Team Reflection on Productivity and Quality

AI tools significantly accelerated repetitive NestJS/TypeORM wiring, 3-level test scaffolding (`*TestingApi`, `*Mother`, `InMemory*` fakes), and PlantUML diagram maintenance, freeing the team to focus on architectural invariants (5-Zone Modular Hexagonal Architecture, `SELECT ... FOR UPDATE` monotonic merge concurrency, SQL-vs-domain tie-breaker parity, and client–backend contract alignment). However, AI outputs required strict guardrails (`python tool/check_architecture.py`, `eslint`, `tsc --noEmit`, `commitlint`, and real PostgreSQL 16 CI suites) and critical human review to prevent subtle environment leaks, documentation drift, and over-engineering. Every team member reviewed and can explain the architecture, bounded generics, SOLID principles, AOP decorators, and concurrency guarantees during the defense.
