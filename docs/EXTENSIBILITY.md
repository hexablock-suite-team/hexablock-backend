# Extensibility Guide — HexaBlock Suite Backend (NestJS)

This document explains how the HexaBlock Suite backend models variability across **GameVariant**s (`hexa_lines`, `hexa_fit`, `hexa_merge`) under the 5-Zone Modular Hexagonal Architecture ([ADR-0003](adr/0003-generic-gameid-and-level-schema.md), [ADR-0005](adr/0005-5-zone-modular-hexagonal-architecture.md), [ADR-0007](adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md), [ADR-0008](adr/0008-backend-patterns-pragmatism-over-gof-quotas.md), [ADR-0009](adr/0009-guest-leaderboard-access-and-cloud-deployment.md)) using bounded generics, and specifies which files are **created or registered** versus **never modified** when adding a new **GameVariant** (e.g., `hexa_fill`).

> **Scope note:** `hexa_sort` is explicitly out of scope for this repository. Do not create `hexa_sort` levels, seeds, endpoints, or fixtures. The step-by-step example below uses a hypothetical `LEVEL_BASED` **GameVariant** named `hexa_fill`.

![Variant Extensibility Architecture](diagrams/extensibility/extensibility.svg)

*(Editable sources: [extensibility.drawio](diagrams/extensibility/extensibility.drawio) · [extensibility.puml](diagrams/extensibility/extensibility.puml))*

---

## 1. Core Extensibility Architecture (OCP & Bounded Generics)

Every **Progress** synchronization, **LeaderboardEntry** query (for both authenticated **PlayerAccount** sessions and unauthenticated guests per [ADR-0009](adr/0009-guest-leaderboard-access-and-cloud-deployment.md)), and **LevelDefinition** management flow is parameterized by `GameId` and delegates variant-specific rules polymorphically with zero `if (gameId === ...)` switches in aggregates, use cases, or controllers.

### 1.1 Separation of Slug Syntax (`GameId`) from Active Capabilities (`GameVariantRegistry`)

- **`GameId.of(raw)`** (`src/shared/core/domain/value-objects/GameId.ts`) validates canonical slug syntax **only** (`^[a-z][a-z0-9_]{1,31}$`). It does not hardcode which **GameVariant**s are active, so a newly registered slug is accepted without altering `GameId.of`.
- **`GameVariantRegistry`** (`src/shared/core/domain/registry/GameVariantRegistry.ts`) is the single source of truth for supported **GameVariant**s and their `GameVariantDescriptor` capabilities:
  - `mode`: `'ENDLESS' | 'LEVEL_BASED'`
  - `supportsLevels`: whether remote **LevelDefinition**s can be listed, published, and updated
  - `supportsPerLevelLeaderboard`: whether `levelNumber` filtering on **LeaderboardEntry** queries is allowed
  - `levelConfigParser`: optional `ILevelConfigParser<TConfig>` for `LEVEL_BASED` variants
- `GameVariantRegistry.createDefault()` exposes the active descriptors (`hexa_lines`, `hexa_fit`, `hexa_merge`), and `withVariant<TConfig>(descriptor)` returns a new immutable registry instance with an added or enriched descriptor.

### 1.2 Bounded-Generic Level Contracts

Rather than storing untyped `Record<string, unknown>` payloads inside domain aggregates, the backend uses bounded generics rooted in `src/shared/core/domain/registry/GameVariantRegistry.ts` and `src/modules/levels/core/domain/entities/LevelDefinition.ts`:

- **`VariantLevelConfig`** (`src/shared/core/domain/registry/GameVariantRegistry.ts`):
  The minimal upper-bound contract (`readonly kind: string`) implemented by every variant's strongly-typed level configuration value object.
- **`ILevelConfigParser<TConfig extends VariantLevelConfig>`** (`src/shared/core/domain/registry/GameVariantRegistry.ts`):
  Pure-domain parser/serializer port with `parse(raw: unknown): TConfig` and `toJSON(config: TConfig): Record<string, unknown>`. Both write use cases (`PublishLevelUseCase`, `UpdateLevelUseCase`) and persistence mappers (`LevelMapper`) resolve the parser polymorphically via `variantRegistry.getRequiredLevelConfigParser(gameId)`.
- **`LevelDefinition<TConfig extends VariantLevelConfig>`** (`src/modules/levels/core/domain/entities/LevelDefinition.ts`):
  Immutable bounded-generic aggregate root sharing one canonical envelope (`gameId`, `levelNumber`, `difficulty`, `version`, `config: TConfig`, `updatedAt`) across all level-based **GameVariant**s (`RF-013`, `UC-019`).

### 1.3 Reference Implementation (`hexa_fit`)

- **`FitLevelConfig`** (`src/modules/levels/core/domain/value-objects/FitLevelConfig.ts`): Implements `VariantLevelConfig` (`readonly kind = 'hexa_fit' as const`), validates duplicate-free axial **Coord** lists for the target **Shape** (`figure.cells`) and **Piece**s (`pieces[].cells`), and enforces `sum(piece.cells.length) === figure.cells.length`.
- **`HexaFitLevelConfigParser`** (`src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts`): Implements `ILevelConfigParser<FitLevelConfig>` by delegating to `FitLevelConfig.fromRaw(raw)` and `config.toJSON()`.
- **Composition-root wiring:**
  - `createLevelsVariantRegistry()` (`src/modules/levels/core/domain/validators/VariantLevelValidatorRegistry.ts`) attaches `new HexaFitLevelConfigParser()` to the `hexa_fit` descriptor via `base.withVariant<FitLevelConfig>(...)`.
  - `LevelsModule` (`src/modules/levels/levels.module.ts`) provides that registry under `LEVELS_VARIANT_REGISTRY` to `ListLevelsUseCase`, `PublishLevelUseCase`, and `UpdateLevelUseCase`.
  - `ProgressModule` (`src/modules/progress/progress.module.ts`) provides `GameVariantRegistry.createDefault()` to `SyncProgressUseCase`, `GetPlayerProgressUseCase`, and `GetLeaderboardUseCase` (which only inspect `mode`, `supportsLevels`, and `supportsPerLevelLeaderboard`).

---

## 2. Step-by-Step: Adding a 4th `LEVEL_BASED` GameVariant (e.g., `hexa_fill`)

### Files to CREATE / REGISTER

1. **Create the variant config value object (`modules/levels/core/domain/value-objects/`):**
   - Create `src/modules/levels/core/domain/value-objects/FillLevelConfig.ts` implementing `VariantLevelConfig` (`readonly kind = 'hexa_fill' as const`) with a pure-domain `fromRaw(raw: unknown): FillLevelConfig` validator and `toJSON()` serializer (following `src/modules/levels/core/domain/value-objects/FitLevelConfig.ts`).
2. **Create the bounded-generic parser (`modules/levels/core/domain/validators/`):**
   - Create `src/modules/levels/core/domain/validators/HexaFillLevelConfigParser.ts` implementing `ILevelConfigParser<FillLevelConfig>` (following `src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts`) and export both from `src/modules/levels/core/domain/index.ts`.
3. **Register the `GameVariantDescriptor` in the registries:**
   - Add `'hexa_fill'` to `ACTIVE_GAME_IDS` and its descriptor (`mode: 'LEVEL_BASED'`, `supportsLevels: true`, `supportsPerLevelLeaderboard: true`) to `DEFAULT_DESCRIPTORS` in `src/shared/core/domain/registry/GameVariantRegistry.ts` (and optionally add a `GameId.HEXA_FILL` convenience constant in `src/shared/core/domain/value-objects/GameId.ts`; `GameId.of('hexa_fill')` already accepts it). Because `ProgressModule` (`src/modules/progress/progress.module.ts`) uses `GameVariantRegistry.createDefault()`, **Progress** synchronization (including **LevelRecord**s) and **LeaderboardEntry** queries work immediately with zero edits to `ProgressModule`.
   - Attach `levelConfigParser: new HexaFillLevelConfigParser()` via `.withVariant<FillLevelConfig>(...)` inside `createLevelsVariantRegistry()` (`src/modules/levels/core/domain/validators/VariantLevelValidatorRegistry.ts`), which `LevelsModule` (`src/modules/levels/levels.module.ts`) already wires into `LEVELS_VARIANT_REGISTRY`.
4. **Optional boot seeder & seed data (`modules/levels/infrastructure/out/`):**
   - If the new **GameVariant** ships bundled starter **LevelDefinition**s, add `HexaFillLevelsData.ts` and `HexaFillLevelsSeeder.ts` under `src/modules/levels/infrastructure/out/` (mirroring `src/modules/levels/infrastructure/out/HexaFitLevelsData.ts` and `src/modules/levels/infrastructure/out/HexaFitLevelsSeeder.ts`) and register the seeder provider in `src/modules/levels/levels.module.ts`.
5. **Optional contract fixtures (`test/_support/fixtures/contracts/`):**
   - Add or extend JSON contract fixtures under `test/_support/fixtures/contracts/` (`levels-contract.fixture.json`, `progress-contract.fixture.json`, `leaderboard-contract.fixture.json`) to pin the client–backend wire format (`RNF-07`).

*(For an `ENDLESS` **GameVariant**, steps 1, 2, and 4 are omitted: only registering the `ENDLESS` descriptor in `GameVariantRegistry` is required.)*

### Files that are NEVER MODIFIED

- **Progress & LevelRecord Domain:** `src/modules/progress/core/domain/entities/PlayerProgress.ts` and `src/modules/progress/core/domain/entities/LevelRecord.ts`
- **Progress & Leaderboard Use Cases:**
  - `src/modules/progress/core/application/SyncProgressUseCase.ts`
  - `src/modules/progress/core/application/GetPlayerProgressUseCase.ts`
  - `src/modules/progress/core/application/GetLeaderboardUseCase.ts`
- **Levels Use Cases:**
  - `src/modules/levels/core/application/ListLevelsUseCase.ts`
  - `src/modules/levels/core/application/PublishLevelUseCase.ts`
  - `src/modules/levels/core/application/UpdateLevelUseCase.ts`
- **AOP Decorators (`src/shared/core/application/aop/`):** `ErrorHandlingUseCaseDecorator.ts`, `LoggingUseCaseDecorator.ts`, `MetricsUseCaseDecorator.ts`, `AuditUseCaseDecorator.ts`, and `decorateUseCase.ts` (applied uniformly to every Driving Port)
- **HTTP Controllers:**
  - `src/modules/progress/infrastructure/in/ProgressController.ts`
  - `src/modules/progress/infrastructure/in/LeaderboardController.ts`
  - `src/modules/levels/infrastructure/in/LevelsController.ts`
- **Level Persistence Adapters:** `src/modules/levels/infrastructure/out/LevelMapper.ts` and `src/modules/levels/infrastructure/out/PostgresLevelRepository.ts`
- **PostgreSQL 16 Migrations (`src/shared/infrastructure/out/persistence/migrations/`):** `1764806400000-CreateUsersTable.ts`, `1764806500000-CreateProgressTables.ts`, and `1764806600000-CreateLevelsTable.ts` (`player_progress`, `player_level_records`, and `levels` partition generically by `game_id` and store variant payloads in `JSONB`)
- **Existing active GameVariants:** `hexa_lines`, `hexa_fit` (`src/modules/levels/core/domain/value-objects/FitLevelConfig.ts`, `src/modules/levels/core/domain/validators/HexaFitLevelConfigParser.ts`), and `hexa_merge`

---

## 3. Executable OCP Verification

The repository enforces this extension contract automatically in `test/application/VariantExtensibility.spec.ts`. That specification registers synthetic 4th `LEVEL_BASED` and `ENDLESS` **GameVariant**s purely through `GameVariantRegistry.withVariant(...)` and exercises `PublishLevelUseCase`, `UpdateLevelUseCase`, `ListLevelsUseCase` (including weak `ETag` computation), `SyncProgressUseCase`, and `GetLeaderboardUseCase` end-to-end without modifying any production use case, entity, or controller.
