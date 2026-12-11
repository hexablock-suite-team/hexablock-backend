# ADR-0009: Optional-JWT guest leaderboard access and cloud HTTPS deployment readiness

- Status: accepted
- Date: 2026-12-10
- Supersedes: leaderboard authentication requirement in [ADR-0007](0007-progress-leaderboard-levels-contracts-and-concurrency.md) (§2)
- Requirements: RF-001, RF-012, RF-015, RNF-07, RNF-11, RNF-12, RNF-17

## Context

[ADR-0007](0007-progress-leaderboard-levels-contracts-and-concurrency.md) (§2) required Bearer JWT authentication on `GET /api/v1/leaderboard`. In the Flutter client (`hexablock-game`), players can play and browse rankings as unauthenticated guests (`RF-001`, `BR-G1`) before creating a `PlayerAccount`, and the Release APK must connect to a public HTTPS backend outside `localhost` (`RNF-11`, `RNF-12`, `RNF-17`). Supporting guest leaderboard reads without masking expired sessions, and packaging the NestJS + PostgreSQL 16 service for cloud HTTPS hosts without vendor lock-in, required settling both the optional-auth boundary and the runtime deployment contract.

## Decision

1. **Optional-JWT Guest Access on `GET /api/v1/leaderboard` (`RF-001`, `RF-012`, `RF-015`):**
   - Requests to `GET /api/v1/leaderboard` with **no `Authorization` header** are permitted in guest mode (`200 OK`) and return `{ gameId, levelNumber, totalEntries, entries, currentPlayer: null }`, where `entries` are `LeaderboardEntry` projections derived strictly from synchronized `Progress` (`BR-G4`) for the requested `GameVariant`.
   - Requests carrying an `Authorization` header with a malformed, invalid, or expired `Bearer` token are **rejected** with `401 SESSION_EXPIRED_OR_INVALID` so authenticated `PlayerAccount` clients detect expired sessions immediately instead of silently degrading to guest mode.
   - Requests with a valid `Bearer` JWT continue to populate `currentPlayer` with the authenticated `PlayerAccount`'s `LeaderboardEntry` (or `null` when that account has no qualifying `Progress` for the queried `GameVariant` / `LevelRecord`).
2. **Cloud HTTPS Deployment Readiness (`RNF-11`, `RNF-12`, `RNF-17`):**
   - Package the backend in a cloud-agnostic, multi-stage **Node 20 Alpine `Dockerfile`** running as a non-root user and binding dynamically to `PORT` so any container platform (e.g., Render, Railway, Fly.io, Cloud Run) can terminate TLS in front of the service.
   - Support optional PostgreSQL 16 TLS via `DB_SSL=true` (`ssl: { rejectUnauthorized: false }` in TypeORM data source configuration) while keeping `synchronize: false` and explicit TypeORM migrations ([ADR-0006](0006-postgresql-16-only-and-typeorm-migrations.md)).
   - Make CORS origins configurable via comma-separated `CORS_ORIGIN` (falling back to permissive origin reflection when unset for mobile/local clients).
   - Keep migrations and boot seeders (`SEED_ON_BOOT=true`) idempotent so `LevelDefinition` fixtures (such as the seeded `hexa_fit` levels) and schema state converge safely on every container restart without manual intervention.

## Considered Options

- **Keep `GET /api/v1/leaderboard` strictly authenticated** — rejected: blocks unauthenticated guest players (`RF-001`) from viewing rankings in the Flutter client until sign-up.
- **Silently degrade invalid or expired `Bearer` tokens to guest mode (`currentPlayer: null`)** — rejected: hides expired JWT sessions from authenticated `PlayerAccount` clients, preventing timely re-authentication and contradicting `RF-015` session-expiry semantics.
- **Vendor-specific deployment scripts or platform-locked config** — rejected: ties the backend to a single hosting provider and adds maintenance overhead compared to a standard multi-stage `Dockerfile` driven purely by environment variables.

## Consequences

- Unauthenticated guests can browse `LeaderboardEntry` rankings for any registered `GameVariant` while authenticated clients preserve strict `401 SESSION_EXPIRED_OR_INVALID` detection.
- `UC-017` and leaderboard HTTP/contract tests (`RNF-07`) cover all three states: guest (no header -> `200 OK`, `currentPlayer: null`), valid JWT (`200 OK` with `currentPlayer`), and invalid/expired JWT (`401 SESSION_EXPIRED_OR_INVALID`).
- The backend is deployable to any HTTPS container host with managed PostgreSQL 16 (`DB_SSL=true`, `CORS_ORIGIN`, `PORT`, `SEED_ON_BOOT=true`) to serve the Flutter Release APK outside `localhost`.
- Separate Flutter client auth/progress contract alignment items (`Q11` / `Q12`) remain out of scope and untouched by this decision.
