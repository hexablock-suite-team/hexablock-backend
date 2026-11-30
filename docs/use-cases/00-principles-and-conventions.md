## Backend Domain Rules & Identifiers

> [← Índice de casos de uso](./README.md)

### Canonical Game Identifiers (gameId)
Mandatory dimension for progress, leaderboards, and levels:
- `hexa_lines` (High-score based)
- `hexa_fit` (Level-based with stars and area-matching pieces)
- `hexa_merge` (High-score based)
*(Note: hexa_sort is NOT implemented)*.

### Cross-Cutting Backend Business Rules
- **BR-G3 (Monotonic Progress Merge):** The server resolves progress conflicts conservatively. Incoming scores only overwrite stored records if strictly higher. For level-based variants, completed levels are unioned and highest stars per level are preserved.
- **BR-G4 (Leaderboard Authority):** Rankings are derived and sorted strictly on the server upon processing valid synced progress.
- **BR-G5 (Account Isolation):** Exactly one progress entry exists per user and game: `UNIQUE(userId, gameId)`. Endpoints enforce userId from verified JWT.
- **Role Enforcement:** Publishing or updating levels (`POST /levels`) requires an authenticated user with `ADMIN` role. Regular players operate under `PLAYER` role.
