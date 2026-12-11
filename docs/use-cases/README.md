### Use Cases — HexaBlock Suite (Backend REST API)
**Version:** 3.2 (Scoped for Backend — Without Hexa Sort, Given/When/Then Criteria, Guest Leaderboard Access per [ADR-0009](../adr/0009-guest-leaderboard-access-and-cloud-deployment.md))  
**Service:** NestJS REST API + PostgreSQL 16  
**Project:** HexaBlock Suite (`hexa_lines`, `hexa_fit`, `hexa_merge`)  
**Architecture & Governance:** [CLAUDE.md](../../CLAUDE.md) / [AGENTS.md](../../AGENTS.md)

This directory contains individual use case specifications scoped **strictly to the backend service**, following the progressive disclosure and context engineering principles. Each document outlines observable endpoint behavior, request/response contracts, and server-side business rules. Mobile UI interactions, gestures, and game loops reside in the client repository.

* [Backend Domain Principles & Business Rules](./00-principles-and-conventions.md)

---

#### Backend Use Cases Index

| ID | Use Case Title | Endpoint / Method | Primary Actor | Linked Requirements | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| [UC-012](./UC-012-crear-cuenta-de-usuario.md) | Create user account | `POST /api/v1/auth/register` | Player | RF-010, RNF-09 | Reviewed |
| [UC-013](./UC-013-iniciar-sesion.md) | Log in | `POST /api/v1/auth/login` | Player, Admin | RF-010, RNF-10 | Reviewed |
| [UC-014](./UC-014-cerrar-sesion.md) | Log out | `POST /api/v1/auth/logout` | Player | RF-010 | Reviewed |
| [UC-016](./UC-016-sincronizar-progreso.md) | Synchronize game progress | `PUT /api/v1/progress/:gameId` / `GET /api/v1/progress` | Player | RF-011, RF-015 | Reviewed |
| [UC-017](./UC-017-consultar-clasificacion-global.md) | Query global leaderboard | `GET /api/v1/leaderboard` | Guest, Player | RF-001, RF-012, RF-015 | Reviewed |
| [UC-019](./UC-019-publicar-o-actualizar-definicion-de-nivel.md) | Publish or update level definition | `GET/POST /api/v1/levels` / `PUT /api/v1/levels/:gameId/:levelNumber` | Admin (write), Guest / Player (read) | RF-013, RF-014, RF-015 | Reviewed |

---

#### Backend Traceability Matrix

##### 1. Actors vs. Use Cases
| Actor | Backend Role | Use Cases |
| :--- | :--- | :--- |
| **Guest** | Unauthenticated mobile client (no `Authorization` header). Read-only access to the public **LevelDefinition** catalog (`GET /api/v1/levels`) and **LeaderboardEntry** rankings (`UC-017`, returning `currentPlayer: null` per [ADR-0009](../adr/0009-guest-leaderboard-access-and-cloud-deployment.md)). | UC-017, UC-019 (read) |
| **Player** | Authenticated **PlayerAccount** with JWT (`role: PLAYER`). Synchronizes **Progress** (and **LevelRecord**s), queries **LeaderboardEntry** rankings with `currentPlayer`, and reads **LevelDefinition**s. | UC-012, UC-013, UC-014, UC-016, UC-017, UC-019 (read) |
| **Admin** | Authorized administrative **PlayerAccount** with JWT (`role: ADMIN`). Publishes and updates **LevelDefinition**s via API (no mobile UI). | UC-013, UC-019 |

*(Note: The "Device Environment" actor is not involved in the backend; the server does not handle local OS lifecycle events).*

##### 2. Requirements Coverage (Backend)
| Functional Area | Requirements | Linked Use Cases | Key Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **Authentication & Accounts** | **RF-010** | UC-012, UC-013, UC-014 | Registration and login using JWT. Passwords hashed with `bcryptjs` (min 10 salt rounds). |
| **Progress Synchronization** | **RF-011** | UC-016 | Mandatory `gameId` dimension. `UNIQUE(userId, gameId)` constraint. Monotonicity: highest score always wins. |
| **Leaderboards** | **RF-001, RF-012** | UC-017 | Server-calculated **LeaderboardEntry** rankings. Optional-JWT guest read access (`currentPlayer: null` per [ADR-0009](../adr/0009-guest-leaderboard-access-and-cloud-deployment.md)); invalid/expired JWT rejected with `401`. Tie-breaker resolved by earliest timestamp (`achievedAt` ascending, then `userId` ascending). |
| **Dynamic Level Management** | **RF-013** | UC-019 | Bounded-generic **LevelDefinition** contract with variant parser validation: in `hexa_fit`, `sum(piece.cells.length) === figure.cells.length`. |
| **API Documentation** | **RF-014** | All endpoints | Complete Swagger / OpenAPI v3 documentation with error envelopes and JWT schemes. |
| **HTTP Responses & Errors** | **RF-015** | All endpoints | Uniform error format `{ "code": string, "message": string, "details"?: any }` without internal database leaks. |
| **Contract Interoperability** | **RNF-07** | All endpoints | Lightweight JSON/OpenAPI contract fixtures aligned with mobile client DTOs. |
| **Security & AOP** | **RNF-08, RNF-09, RNF-10** | UC-012, UC-013, UC-019 | Audit/logging decorators without external AOP packages. OWASP Top 10 for LLMs compliance. |

---

#### Non-Negotiable Domain Rules
1. **Canonical GameVariant Identifiers (`gameId`):**
   - `hexa_lines`
   - `hexa_fit`
   - `hexa_merge`
   *(Hexa Sort is explicitly out of scope; do not generate code or endpoints for sort).*
2. **Monotonic Progress Merge (BR-G3):** The server never degrades player **Progress** or **LevelRecord**s; it merges conservatively against stored records in PostgreSQL 16.
3. **Leaderboard Authority (BR-G4):** **LeaderboardEntry** rankings are strictly derived from synchronized **Progress** and ordered by the server database.
