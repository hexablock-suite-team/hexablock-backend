# Architecture Decision Records (Backend)

Decisions that are hard to reverse, surprising without context, and the result of a real
trade-off. Read the ones that touch the area you are working in before changing it.

Format and rules: [`.agents/skills/domain-modeling/ADR-FORMAT.md`](../../.agents/skills/domain-modeling/ADR-FORMAT.md).
ADRs are immutable once merged: to change a decision, add a new ADR that supersedes the
old one and mark the old one `superseded by ADR-NNNN`.

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-backend-stack-nestjs-db.md) | NestJS with PostgreSQL in production and SQLite for local development | partially superseded by [ADR-0005](0005-5-zone-modular-hexagonal-architecture.md), [ADR-0006](0006-postgresql-16-only-and-typeorm-migrations.md) |
| [0002](0002-domain-purity-typescript.md) | Domain layer is pure TypeScript with zero framework or ORM imports | accepted (paths updated by [ADR-0005](0005-5-zone-modular-hexagonal-architecture.md)) |
| [0003](0003-generic-gameid-and-level-schema.md) | Variant-agnostic backend partitioned by `gameId` with a unified level schema | partially superseded by [ADR-0007](0007-progress-leaderboard-levels-contracts-and-concurrency.md), [ADR-0008](0008-backend-patterns-pragmatism-over-gof-quotas.md) |
| [0004](0004-testing-strategy.md) | Hybrid layered testing strategy with in-memory fakes and contract fixtures | partially superseded by [ADR-0006](0006-postgresql-16-only-and-typeorm-migrations.md), [ADR-0007](0007-progress-leaderboard-levels-contracts-and-concurrency.md) |
| [0005](0005-5-zone-modular-hexagonal-architecture.md) | 5-Zone Modular Hexagonal Architecture across bounded contexts | accepted |
| [0006](0006-postgresql-16-only-and-typeorm-migrations.md) | PostgreSQL 16 only in backend with explicit TypeORM migrations | accepted |
| [0007](0007-progress-leaderboard-levels-contracts-and-concurrency.md) | Variant-polymorphic progress, leaderboard, level contracts, and 3-level test architecture | partially superseded by [ADR-0009](0009-guest-leaderboard-access-and-cloud-deployment.md) |
| [0008](0008-backend-patterns-pragmatism-over-gof-quotas.md) | Backend design patterns follow Hexagonal + tactical DDD pragmatism rather than GoF quotas | accepted |
| [0009](0009-guest-leaderboard-access-and-cloud-deployment.md) | Optional-JWT guest leaderboard access and cloud HTTPS deployment readiness | accepted |
