# ADR-0004: Hybrid layered testing strategy with in-memory fakes and contract fixtures

- Status: partially superseded by [ADR-0006](0006-postgresql-16-only-and-typeorm-migrations.md) and [ADR-0007](0007-progress-leaderboard-levels-contracts-and-concurrency.md) (`test/adapters` consolidated into `test/integration` on real PostgreSQL 16; `test/application` standardized on 3-level `*TestingApi` + `*Mother` pattern)
- Date: 2026-11-29
- Requirements: RNF-04, RNF-05, RNF-06, RNF-07, RNF-09, RNF-10, RNF-12

## Context

The backend must verify pure domain rules (monotonic progress merge `BR-G3`, leaderboard authority and tie-breakers `BR-G4`, account isolation `BR-G5`, `hexa_fit` level geometry validation `RF-013`), application use cases, AOP decorators (`RNF-08`), REST endpoints with JWT and `gameId` filtering (`RF-010`–`RF-015`), and client–backend DTO contracts (`RNF-07`).

## Decision

Adopt the same **hybrid, layered Classical-school testing strategy** established across the HexaBlock Suite:

- **`test/domain/`:** Pure TypeScript unit tests in Jest using AAA (`// Given`, `// When`, `// Then`) and `should_<expected_result>_when_<condition>` naming. Direct constructors for simple VOs; fluent Builders (`ProgressBuilder`, `LevelDefinitionBuilder`) for complex structures. Zero mocks (`jest.fn()`).
- **`test/application/`:** Sociable use-case tests running against real `src/domain/` and hand-written **in-memory fake repositories** (`InMemoryUserRepository`, `InMemoryProgressRepository`, `InMemoryLevelRepository`, `FakePasswordHasher`, `FakeTokenService`, `FixedClock`). Mocks/spies are used strictly for observable AOP decorator interactions (`ILogger`, `IMetricsCollector`).
- **`test/adapters/`:** Mapper round-trip tests and HTTP exception translation tests.
- **`test/integration/`:** End-to-end HTTP tests using NestJS + `supertest` with in-memory persistence (in-memory fakes or SQLite `:memory:`), plus validation of all >= 15 bundled `hexa_fit` JSON levels.
- **`test/contracts/`:** Shared JSON/OpenAPI contract fixture tests validating request/response payloads, mandatory `gameId` filtering, and HTTP error envelopes against the Flutter client contract expectations.
- **Informational coverage in CI:** CI enforces all test suites and `tool/check_architecture.py` import/naming guards, reporting layer coverage without a hard percentage gate.

## Considered Options

- **Mock repositories with `jest.fn()` in every use-case test** — rejected: couples tests to internal repository call sequences instead of resulting state and breaks on refactors.
- **Require an external PostgreSQL server for unit and integration tests** — rejected: slows test feedback and adds infrastructure flakiness in CI.
- **Native Pact broker binary verification (`@pact-foundation/pact-node`)** — rejected for v1 in favor of deterministic JSON/OpenAPI contract fixtures shared between the client and backend repos.

## Consequences

- Full unit, application, adapter, integration, and contract test suites execute in seconds in CI with zero external containers.
- Enforcement: `python3 tool/check_architecture.py` verifies import boundaries and `should_<result>_when_<condition>` test names on every PR.
