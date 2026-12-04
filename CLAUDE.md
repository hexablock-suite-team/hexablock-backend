# CLAUDE.md — HexaBlock Suite (Backend API)

See [AGENTS.md](AGENTS.md) for the authoritative engineering rules, 5-zone Modular Hexagonal Architecture boundaries ([ADR-0005](docs/adr/0005-5-zone-modular-hexagonal-architecture.md)), PostgreSQL 16 persistence standards ([ADR-0006](docs/adr/0006-postgresql-16-only-and-typeorm-migrations.md)), REST contracts and 3-level Classical-school testing conventions ([ADR-0007](docs/adr/0007-progress-leaderboard-levels-contracts-and-concurrency.md), [docs/TESTING_ARCHITECTURE.md](docs/TESTING_ARCHITECTURE.md)).

All rules in `AGENTS.md` apply without exception:
- **Bounded Contexts & 5-Zone Hexagonal Layout:** `src/shared/` + `src/modules/{identity,progress,levels}/{ports/{in,out}, core/{application,domain}, infrastructure/{in,out}}`.
- **PostgreSQL 16 Only:** TypeORM + `pg` with `synchronize: false` and explicit migrations in all environments (`docker-compose.yml` locally, `postgres:16-alpine` in CI).
- **Testing:** Four Jest suites (`domain`, `application`, `integration`, `contracts`); strict 3-level `*.spec.ts -> *TestingApi -> *Mother` pattern in `test/application/` using hand-written `InMemory*` fakes; real PostgreSQL 16 in `test/integration/` and `test/contracts/`.
- **Verification Gate:** `python tool/check_architecture.py`, `npm run lint`, `npm run typecheck`, `npm run build`, and `npm test`.
