# Extensibility Guide — HexaBlock Suite Backend (NestJS)

This document explains how the HexaBlock Suite backend models variability across **GameVariant**s (`hexa_lines`, `hexa_fit`, `hexa_merge`) under the 5-Zone Modular Hexagonal Architecture ([ADR-0003](adr/0003-generic-gameid-and-level-schema.md), [ADR-0005](adr/0005-5-zone-modular-hexagonal-architecture.md), [ADR-0007](adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md)) and which files are **created** versus **never modified** when adding a new variant (e.g., `hexa_fill`).

---

## 1. Core Extensibility Principle (Open/Closed Principle)

Every progress synchronization, leaderboard query, and level-management flow is parameterized by the canonical `GameId` dimension and delegates variant-specific rules polymorphically to `GameVariantRegistry` in `src/shared/core/domain/`:

- **`GameVariantDescriptor` & Policies:** Declares play mode (`'ENDLESS' | 'LEVEL_BASED'`), whether per-level `LevelRecord`s and `levelNumber` leaderboard filters are supported, whether remote `LevelDefinition`s are served, and the variant's `ILevelConfigValidator`.
- **`GameVariantRegistry`:** Maps each canonical `GameId` to its descriptor/validator with zero `if (gameId === ...)` branches in aggregates, use cases, or controllers.
- **Canonical `LevelDefinition` Envelope (`RF-013`, `ADR-0007`):** Shares one envelope (`gameId`, `levelNumber`, `difficulty`, `version`, `config`) where `config` carries the variant-specific JSONB structure validated by the registered `ILevelConfigValidator`.

---

## 2. Step-by-Step: Adding a New Variant (e.g. `hexa_fill`)

### Files to CREATE / REGISTER

1. **Canonical Identifier & Variant Validator (`src/shared/core/domain/`):**
   - Add `'hexa_fill'` to `ACTIVE_GAME_IDS` in `GameId.ts`.
   - Implement `HexaFillLevelValidator` (`ILevelConfigValidator`) if the variant is `LEVEL_BASED`, and register its `GameVariantDescriptor` in `GameVariantRegistry`.
2. **Seed Levels & Contract Fixtures (if `LEVEL_BASED`):**
   - Add JSON level seed definitions and contract fixtures under `src/shared/infrastructure/out/persistence/seeders/` and `test/_support/fixtures/`.

### Files that are NEVER MODIFIED

- `src/modules/progress/core/domain/Progress.ts`
- `src/modules/progress/core/application/*` (`SyncProgressUseCase`, `GetProgressUseCase`, `GetLeaderboardUseCase`)
- `src/modules/levels/core/application/*` (`GetLevelsUseCase`, `PublishLevelUseCase`, `UpdateLevelUseCase`)
- `src/shared/core/application/aop/*` (AOP decorators apply automatically to every variant)
- `src/modules/{progress,levels}/infrastructure/in/controllers/*`
- PostgreSQL 16 tables and TypeORM migrations (`player_progress`, `player_level_records`, and `levels` partition generically by `game_id` and store variant payloads in `JSONB`)
- Existing variants (`hexa_lines`, `hexa_fit`, `hexa_merge`)
