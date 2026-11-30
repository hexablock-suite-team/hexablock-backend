# Extensibility Guide — HexaBlock Suite Backend (NestJS)

This document explains how the HexaBlock Suite backend models variability across game variants (`hexa_lines`, `hexa_fit`, `hexa_merge`) and which files must be **created** versus **never modified** when adding a new variant (e.g., `hexa_fill` or `hexa_sort`).

---

## 1. Core Extensibility Principle (Open/Closed Principle)

Every synchronization, leaderboard, and level-management flow in the backend is parameterized by the canonical `gameId` dimension and delegates variant-specific rules to registered policies:

- **`IGameVariantBackendFactory` / `IGameVariantPolicy<TLevelSpec>`:** defines whether a variant is endless (`high_score`) or level-based (`level_stars`), validates variant-specific progress invariants, specifies leaderboard ranking/tie-breaking (`IRankingStrategy`), and provides the variant's level payload validator (`ILevelValidationStrategy<TLevelSpec>`).
- **`GameVariantRegistry`:** maps each canonical `gameId` to its registered policy/factory.
- **Generic Level Envelope (`RF-013`):** every level shares a common envelope (`gameId`, `levelId`, `version`, `difficulty`, `spec`) where `spec` holds the per-`gameId` section validated by the variant's `ILevelValidationStrategy`.

---

## 2. Step-by-Step: Adding a New Variant (e.g. `hexa_fill`)

### Files to CREATE

1. **Domain Variant Policy & Level Validator (`src/domain/variants/hexa_fill/`):**
   - `hexa_fill_level_spec.ts` — immutable value object representing the `hexa_fill` section inside the generic level schema.
   - `hexa_fill_level_validator.ts` — implements `ILevelValidationStrategy<HexaFillLevelSpec>` (e.g. verifying board coordinates and paint constraints).
   - `hexa_fill_factory.ts` — implements `IGameVariantBackendFactory`, binding `gameId = 'hexa_fill'`, its progress model policy (`LevelStarsProgressPolicy` or `HighScoreProgressPolicy`), ranking strategy, and level validator.
2. **DI Registration (`src/infrastructure/di/`):**
   - Register `HexaFillBackendFactory` in the `GameVariantRegistry` provider list.
3. **Seed Levels & Contract Fixtures (`test/_support/fixtures/`):**
   - Add JSON level fixtures and contract test cases for `gameId: "hexa_fill"`.

### Files that are NEVER MODIFIED

- `src/application/use-cases/sync-progress.use-case.ts`
- `src/application/use-cases/get-leaderboard.use-case.ts`
- `src/application/use-cases/get-levels.use-case.ts`
- `src/application/use-cases/upsert-level.use-case.ts`
- `src/application/decorators/*` (AOP decorators apply automatically to the new variant)
- `src/adapters/controllers/*` (ProgressController, LeaderboardController, LevelsController)
- Database schema / migrations (progress and level tables partition generically by `gameId`)
- Existing variants (`hexa_lines`, `hexa_fit`, `hexa_merge`)
