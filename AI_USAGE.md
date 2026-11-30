# AI Usage Documentation

**Repository:** hexablock-backend — HexaBlock Suite Backend (NestJS REST API)
**Course:** Desarrollo de Software NRC 15671
**Last updated:** 2026-11-29

---

## Tools Used

| Tool        | Model                  | Role                                                                                                                     |
| ----------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Antigravity | Gemini 4 Argon (High)  | Extract shared project skills/specifications from the client repo and adapt Clean Architecture, ADR, CI, and testing docs for the NestJS backend. |

---

## Usage Log Template

### Entry XXX — Task overview title

**Task:** description of the asked task.

**Session Prompts (paraphrase):** paraphrasing of the session user's prompts to complete the task at hand.

**Result obtained:** tangible results obtained. Files/Folders, code, tests, compilation.

**Team modifications:** description for the team's asked modifications to the provided implementation. There could be none.

**Lessons learned:** what is the lesson learned behind the session?

---

## Usage Log

### Entry 001 — Extract shared project assets and adapt architecture & testing standards for the NestJS backend

**Task:** Identify all shared folders and documents from the Flutter client repository (`hexablock-game`), exclude client-only Dart/Flutter source directories (`lib/`, `android/`, `web/`), and adapt the engineering rules (`AGENTS.md`, `CLAUDE.md`), domain glossary (`GLOSSARY.md`), architecture/testing/extensibility documentation (`docs/`), ADRs (`docs/adr/0001`–`0004`), `.gitignore`, GitHub Actions CI pipeline (`.github/workflows/ci.yml`), and Clean Architecture guard scripts (`tool/check_architecture.py`, `tool/summarize_coverage.py`) for the NestJS + TypeScript backend.

**Session Prompts (paraphrase):** "Review the Flutter client repository and identify which folders and files should be shared with the new NestJS backend repository. Then copy all recommended shared files (excluding client-only folders like `lib/`) and adapt the Dart/Flutter rules, docs, `.gitignore`, and CI scripts directly to NestJS/TypeScript so they are ready to paste into the backend repository."

**Result obtained:**
- Copied shared agent skills and lockfile (`.agents/`, `.claude/`, `skills-lock.json`), project specifications (`docs/EnunciadoProyecto-HexaBlockSuite.html`, `docs/REQUIREMENTS_CATALOG.md`), agent workflow configs (`docs/agents/`), and the 19 use-case specifications (`docs/use-cases/`).
- Adapted `AGENTS.md`, `CLAUDE.md`, `GLOSSARY.md`, `README.md`, `.gitignore`, `docs/ARCHITECTURE.md`, `docs/TESTING_ARCHITECTURE.md`, `docs/EXTENSIBILITY.md`, and `docs/adr/0001`–`0004` to NestJS + TypeScript + SQLite/PostgreSQL + Jest/Supertest.
- Adapted `.github/workflows/ci.yml`, `tool/check_architecture.py`, and `tool/summarize_coverage.py` to enforce TypeScript Clean Architecture layer boundaries (`src/domain/`, `src/application/`, `src/adapters/`) and `should_<expected_result>_when_<condition>` test naming in Jest (`*.spec.ts` / `*.test.ts`).

**Team modifications:** Confirmed excluding Dart's `lib/` directory and requested pre-adapting all Dart-specific configuration and documentation files to NestJS before moving them to the new repository.

**Lessons learned:** Separating shared domain specifications (`GLOSSARY.md`, `REQUIREMENTS_CATALOG.md`, `docs/use-cases/`) from stack-specific enforcement (`ADR-0001`–`0004`, `tool/check_architecture.py`, `.gitignore`) allows the backend repository to inherit the exact same Clean Architecture discipline, `gameId` contracts, and Classical-school testing conventions without carrying over Dart/Flutter build artifacts.
