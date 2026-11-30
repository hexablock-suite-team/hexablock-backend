# Architecture Decision Records (Backend)

Decisions that are hard to reverse, surprising without context, and the result of a real
trade-off. Read the ones that touch the area you are working in before changing it.

Format and rules: [`.agents/skills/domain-modeling/ADR-FORMAT.md`](../../.agents/skills/domain-modeling/ADR-FORMAT.md).
ADRs are immutable once merged: to change a decision, add a new ADR that supersedes the
old one and mark the old one `superseded by ADR-NNNN`.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-backend-stack-nestjs-db.md) | NestJS with PostgreSQL in production and SQLite for local development | accepted |
| [0002](0002-domain-purity-typescript.md) | Domain layer is pure TypeScript with zero framework or ORM imports | accepted |
| [0003](0003-generic-gameid-and-level-schema.md) | Variant-agnostic backend partitioned by `gameId` with a unified level schema | accepted |
| [0004](0004-testing-strategy.md) | Hybrid layered testing strategy with in-memory fakes and contract fixtures | accepted |
