# ADR-0007: Variant-polymorphic progress, leaderboard, level contracts, and 3-level test architecture

- Status: partially superseded by [ADR-0009](0009-guest-leaderboard-access-and-cloud-deployment.md)
- Date: 2026-12-03
- Supersedes: level wire field names in [ADR-0003](0003-generic-gameid-and-level-schema.md) and `test/adapters/` suite split in [ADR-0004](0004-testing-strategy.md)
- Requirements: RF-010, RF-011, RF-012, RF-013, RF-014, RF-015, RNF-01, RNF-05, RNF-06, RNF-07, RNF-08, RNF-09, RNF-10

## Context

Aligning the backend API with the Flutter client (`hexablock-game`), use cases (`UC-012`–`UC-014`, `UC-016`, `UC-017`, `UC-019`), and ES/EN client localization required settling exact wire formats, concurrency semantics, JWT session defaults, closed error codes, and high-altitude testing seams.

## Decision

1. **REST Routing & Session Contract:**
   - Unversioned readiness probe at `GET /api/health`; versioned domain endpoints under `/api/v1/{auth,progress,leaderboard,levels}`.
   - Stateless JWT access tokens default to `24h` (`86400` seconds via `JWT_EXPIRES_IN`) with claims `{ sub, username, email, role }`. `POST /api/v1/auth/logout` requires Bearer JWT and returns `{ loggedOut: true, timestamp }`.
2. **Progress & Leaderboard Semantics (`BR-G3`, `BR-G4`, `BR-G5`):**
   - `PUT /api/v1/progress/:gameId` synchronizes one `(userId, gameId)` aggregate root inside a PostgreSQL transaction using `INSERT ... ON CONFLICT DO NOTHING` + `SELECT ... FOR UPDATE` so concurrent syncs from multiple devices never lose monotonic improvements. Orphaned JWT foreign-key violations (`23503`) map to `401 SESSION_EXPIRED_OR_INVALID`.
   - `ENDLESS` variants (`hexa_lines`, `hexa_merge`) require `bestScore` and reject non-empty `levelRecords`; `LEVEL_BASED` variants (`hexa_fit`) merge `levelRecords` (`max` stars/score, `min` non-null moves/time) and derive root `bestScore = sum(levelRecords.bestScore)`. Server stamps `achievedAt = clock.now()` strictly when `bestScore` increases.
   - `GET /api/v1/progress` returns deterministic zero-state snapshots for unsynced variants. `GET /api/v1/leaderboard` (authenticated) excludes `score === 0`, orders deterministically by `score DESC, achievedAt ASC, userId ASC`, and returns `{ gameId, levelNumber, totalEntries, entries, currentPlayer }`.
3. **Canonical `LevelDefinition` Contract (`RF-013`, `UC-019`):**
   - Wire envelope uses `{ gameId, levelNumber, difficulty, version, config }`. For `hexa_fit`, `config` carries `{ figure: { cells }, pieces: [{ pieceId, cells }], parMoves?, parSeconds?, levelId?, solution? }` validated for non-empty duplicate-free integer axial `(q, r)` coordinates and exact area equality (`sum(piece.cells.length) === figure.cells.length`); `parMoves`/`parSeconds` are integers >= 1, and each `solution` step `{ pieceId, rotation: 0-5, origin }` references a distinct piece. Ordering is owned by `levelNumber` (an `order` field is ignored). `levelId` is unique per `gameId`, enforced by the partial unique index `UQ_levels_game_level_id` and surfaced as `409 DUPLICATE_LEVEL_ID` on publish and update (issue #7).
   - `GET /api/v1/levels?gameId=hexa_fit` is public, ordered by `levelNumber ASC`, and supports weak `ETag` (`If-None-Match` -> `304`). `POST /api/v1/levels` creates at `version = 1`; `PUT /api/v1/levels/:gameId/:levelNumber` increments `version` while preserving existing player `LevelRecord`s.
4. **Closed Error Catalog & AOP Pipeline (`RF-015`, `RNF-08`):**
   - `DomainExceptionFilter` emits `{ statusCode, code, message, details?, timestamp, path }` restricted to the closed 16-code `SCREAMING_SNAKE_CASE` catalog (`VALIDATION_ERROR`, `UNSUPPORTED_GAME_ID`, `UNSUPPORTED_VARIANT_OPERATION`, `INVALID_LEVEL_AREA`, `INVALID_LEVEL_CONFIG`, `INVALID_CREDENTIALS`, `SESSION_EXPIRED_OR_INVALID`, `UNAUTHORIZED`, `FORBIDDEN_ROLE`, `LEVEL_NOT_FOUND`, `RESOURCE_NOT_FOUND`, `DUPLICATE_ACCOUNT`, `DUPLICATE_LEVEL_NUMBER`, `DUPLICATE_LEVEL_ID`, `RATE_LIMIT_EXCEEDED`, `INTERNAL_SERVER_ERROR`).
   - Driving Ports are wrapped via `provideUseCaseWithAop` (`ErrorHandlingUseCaseDecorator -> LoggingUseCaseDecorator -> MetricsUseCaseDecorator -> [AuditUseCaseDecorator]`).
5. **Four Test Suites & Two Seams:**
   - Consolidate `test/adapters/` into `test/integration/`, leaving four Jest suites: `domain`, `application`, `integration`, and `contracts`.
   - Enforce the strict 3-level pattern in `test/application/` (`*.spec.ts` -> fluent `*TestingApi` with hand-written `InMemory*` fakes -> `*Mother`s for Aggregate Roots and Value Objects), with zero `jest-mock-extended` and zero raw `jest.fn()` inside `test/application/*.spec.ts`.

## Considered Options

- **Optimistic locking returning `409 Conflict` on concurrent progress sync** — rejected: penalizes legitimate multi-device offline players when monotonic merge is associative, commutative, and idempotent.
- **Separate `test/adapters/` unit suite with mocked repositories** — rejected: consolidating mapper, guard, filter, and HTTP endpoint tests into `test/integration/` against real PostgreSQL 16 catches real serialization, SQL, and HTTP wiring defects at Seam 2.

## Consequences

- Client and backend share unambiguous JSON schemas, localized error codes, and deterministic concurrency and ranking rules across all active variants.

