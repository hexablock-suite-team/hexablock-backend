# ADR-0008: Backend design patterns follow Hexagonal + tactical DDD pragmatism rather than GoF quotas

- Status: accepted
- Date: 2026-12-09
- Supersedes: GoF pattern mandates (`Strategy + Factory Registry` phrasing and `LevelDefinitionBuilder` requirement) in [ADR-0003](0003-generic-gameid-and-level-schema.md)
- Requirements: RF-011, RF-012, RF-013, RNF-01, RNF-02, RNF-03, RNF-08

## Context

[ADR-0003](0003-generic-gameid-and-level-schema.md) referenced GoF pattern names (`IGameVariantPolicy`, `ILevelValidationStrategy`, `LevelDefinitionBuilder`) aligned with the client game-engine specification, where `Strategy` and `Abstract Factory` are mandatory for the generic gameplay engine (`hexablock-game`). In the NestJS REST backend, forcing extra GoF creational or behavioral hierarchies (such as a dedicated `Abstract Factory` family or `LevelDefinitionBuilder`) where `GameVariantRegistry`, `GameVariantDescriptor`, and `ILevelConfigValidator` already keep use cases and controllers variant-agnostic adds boilerplate without solving a real problem.

## Decision

1. **No GoF quotas in the backend:** GoF design patterns are **not** treated as mandatory checklists in `hexablock-backend`. Additional GoF patterns are introduced **only when they solve a concrete problem** of extensibility, creation, or decoupling (such as eliminating `gameId` conditionals or isolating cross-cutting concerns).
2. **Hexagonal + tactical DDD focus:** The backend centers on **5-Zone Modular Hexagonal Architecture + tactical DDD** ([ADR-0005](0005-5-zone-modular-hexagonal-architecture.md)), retaining the patterns that already deliver clear value:
   - **Adapter / Repository & Mapper** for PostgreSQL 16 persistence, password hashing, and JWT signing behind Driven Ports.
   - **Decorator / Proxy (AOP)** over `IUseCase<TCommand, TResult>` (`provideUseCaseWithAop`) without external AOP libraries (`RNF-08`).
   - **Strategy / Registry (`GameVariantRegistry`) & Factory** only where they simplify variant-agnostic behavior without over-engineering (e.g., `ILevelConfigValidator` and variant descriptors).
3. **No speculative refactoring:** Existing working code will not be refactored solely to introduce `Abstract Factory`, `LevelDefinitionBuilder`, or wrapper classes.

## Considered Options

- **Enforce client-style `Abstract Factory` + `Builder` hierarchies in the backend** — rejected: duplicates `GameVariantRegistry` + `LevelDefinition.create(...)` responsibilities and adds indirection without improving extensibility or testability.

## Consequences

- `AGENTS.md` and code reviews evaluate backend patterns by real problem-solving value rather than GoF pattern count.
- `GameVariantRegistry` + `ILevelConfigValidator` remain the canonical OCP extension point (`RNF-01`) without requiring `LevelDefinitionBuilder` or `IGameVariantPolicy` wrappers.
