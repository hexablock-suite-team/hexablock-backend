### Use Cases — HexaBlock Suite (Backend REST API)
**Version:** 3.1 (Scoped for Backend — Without Hexa Sort, Given/When/Then Criteria)  
**Service:** NestJS REST API + PostgreSQL  
**Project:** HexaBlock Suite (`hexa_lines`, `hexa_fit`, `hexa_merge`)  
**Architecture & Governance:** [CLAUDE.md](../../CLAUDE.md) / [AGENTS.md](../../AGENTS.md)

This directory contains individual use case specifications scoped **strictly to the backend service**, following the progressive disclosure and context engineering principles. Each document outlines observable endpoint behavior, request/response contracts, and server-side business rules. Mobile UI interactions, gestures, and game loops reside in the client repository.

* [Backend Domain Principles & Business Rules](./00-principles-and-conventions.md)

---

#### Backend Use Cases Index

| ID | Use Case Title | Endpoint / Method | Primary Actor | Linked Requirements | Status |
| :--- | :--- | :--- | :--- | :--- | :---: |
| [UC-012](./UC-012-create-account.md) | Create user account | `POST /auth/register` | Player | RF-010, RNF-09 | Reviewed |
| [UC-013](./UC-013-login.md) | Log in | `POST /auth/login` | Player, Admin | RF-010, RNF-10 | Reviewed |
| [UC-014](./UC-014-logout.md) | Log out | `POST /auth/logout` | Player | RF-010 | Reviewed |
| [UC-016](./UC-016-sync-progress.md) | Synchronize game progress | `POST /games/:gameId/progress` | Player | RF-011, RF-015 | Reviewed |
| [UC-017](./UC-017-get-leaderboard.md) | Query global leaderboard | `GET /games/:gameId/leaderboard` | Player | RF-012, RF-015 | Reviewed |
| [UC-019](./UC-019-publish-level.md) | Publish or update level definition | `POST /levels` / `PUT /levels/:id` | Admin | RF-013, RF-014, RF-015 | Reviewed |

---

#### Backend Traceability Matrix

##### 1. Actors vs. Use Cases
| Actor | Backend Role | Use Cases |
| :--- | :--- | :--- |
| **Player** | Authenticated mobile client with JWT (`role: PLAYER`). Consumes progress sync and leaderboard endpoints. | UC-012, UC-013, UC-014, UC-016, UC-017 |
| **Admin** | Authorized administrative user with JWT (`role: ADMIN`). Publishes levels via API (no mobile UI). | UC-013, UC-019 |

*(Note: The "Device Environment" actor is not involved in the backend; the server does not handle local OS lifecycle events).*

##### 2. Requirements Coverage (Backend)
| Functional Area | Requirements | Linked Use Cases | Key Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **Authentication & Accounts** | **RF-010** | UC-012, UC-013, UC-014 | Registration and login using JWT. Passwords hashed with `bcrypt` (min 10 salt rounds). |
| **Progress Synchronization** | **RF-011** | UC-016 | Mandatory `gameId` dimension. `UNIQUE(userId, gameId)` constraint. Monotonicity: highest score always wins. |
| **Leaderboards** | **RF-012** | UC-017 | Server-calculated rankings. Tie-breaker resolved by earliest timestamp (`achievedAt` ascending). |
| **Dynamic Level Management** | **RF-013** | UC-019 | Generic JSON schema with area validation: in `hexa_fit`, `sum(piece.areas) == figure.area`. |
| **API Documentation** | **RF-014** | All endpoints | Complete Swagger / OpenAPI v3 documentation with error envelopes and JWT schemes. |
| **HTTP Responses & Errors** | **RF-015** | All endpoints | Uniform error format `{ "code": string, "message": string, "details"?: any }` without internal database leaks. |
| **Contract Interoperability** | **RNF-07** | All endpoints | Lightweight JSON/OpenAPI contract fixtures aligned with mobile client DTOs. |
| **Security & AOP** | **RNF-08, RNF-09, RNF-10** | UC-012, UC-013, UC-019 | Audit/logging decorators without external AOP packages. OWASP Top 10 for LLMs compliance. |

---

#### Non-Negotiable Domain Rules
1. **Canonical Game Identifiers (`gameId`):**
   - `hexa_lines`
   - `hexa_fit`
   - `hexa_merge`
   *(Hexa Sort is explicitly out of scope; do not generate code or endpoints for sort).*
2. **Monotonic Progress Merge (BR-G3):** The server never degrades player records; it merges conservatively against stored records in PostgreSQL.
3. **Leaderboard Authority (BR-G4):** Leaderboard rankings are strictly derived from synchronized progress and ordered by the server database.
