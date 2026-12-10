# ADR-0003: Variant-agnostic backend partitioned by `gameId` with a unified level schema

- Status: partially superseded by [ADR-0007](0007-progress-leaderboard-levels-contracts-and-concurrency.md) and [ADR-0008](0008-backend-patterns-pragmatism-over-gof-quotas.md) (wire fields refined by ADR-0007; GoF pattern/`LevelDefinitionBuilder` mandates replaced by Hexagonal + DDD pragmatism in ADR-0008)
- Date: 2026-11-29
- Requirements: RF-011, RF-012, RF-013, RNF-01, RNF-08

## Context

The backend serves three active variants (`hexa_lines`, `hexa_fit`, `hexa_merge`) and must support adding a fourth or fifth variant without modifying existing use cases, controllers, or database tables (`RNF-01`). Variants differ in their progress structure (endless high-score vs. per-level stars/moves/time) and level payload structure (`hexa_fit` requires target figure coordinates and polyhex pieces whose areas sum to the figure area).

## Decision

1. **Mandatory `gameId` dimension:** Every progress synchronization (`RF-011`), leaderboard query (`RF-012`), and level endpoint (`RF-013`) requires a canonical `gameId`.
2. **Strategy + Factory Registry:** Variant-specific rules (progress validation/merge policy, leaderboard tie-breaking, and level payload validation) are encapsulated behind `IGameVariantPolicy` / `ILevelValidationStrategy` and resolved through `GameVariantRegistry` by `gameId`.
3. **Single Generic Level Schema (`RF-013`):** Level definitions use one common envelope (`gameId`, `levelId`, `version`, `difficulty`, `spec`) with a per-`gameId` payload section inside `spec`, constructed and validated via `LevelDefinitionBuilder`.

## Considered Options

- **Separate endpoints and tables per variant (`/hexa-lines/progress`, `/hexa-fit/levels`)** — rejected: duplicates controllers, use cases, and repositories per game and fails `RNF-01`.
- **`switch (gameId)` inside use cases** — rejected: violates the Open/Closed Principle (`RNF-03`) because adding a variant forces edits to core use cases.

## Consequences

- Use cases (`SyncProgressUseCase`, `GetLeaderboardUseCase`, `GetLevelsUseCase`, `UpsertLevelUseCase`) and AOP decorators (`RNF-08`) are written once and apply uniformly to all variants.
- Adding a new variant requires only registering a new variant policy/validator in `GameVariantRegistry` and adding level JSON data if applicable.
